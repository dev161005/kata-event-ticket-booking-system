import crypto from "node:crypto";
import mongoose from "mongoose";
import ContactMessage from "../models/contact-message.model.js";
import EmailLog from "../models/email-log.model.js";
import { env } from "../config/env.js";
import { enqueueEmail } from "./email-queue.service.js";
import { renderEmailTemplate } from "./email.service.js";

export const CONTACT_SUBJECTS = [
  "General Inquiry",
  "Booking Issue",
  "Payment Issue",
  "Ticket / QR Code Issue",
  "Cancellation Request",
  "Event Information",
  "Other",
];

export function escapeSafeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function generateReference() {
  const bytes = crypto.randomBytes(5).toString("hex").toUpperCase();
  const time = Date.now().toString(36).toUpperCase();
  return `EB-CNT-${time}-${bytes}`;
}

async function createUniqueReference() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const referenceNumber = generateReference();
    if (!(await ContactMessage.exists({ referenceNumber }))) {
      return referenceNumber;
    }
  }
  throw new Error("Unable to generate a unique contact reference");
}

async function enqueueSafely(entry) {
  try {
    if (!env.emailEnabled) return { created: false, disabled: true };
    return await enqueueEmail(entry);
  } catch (error) {
    console.error(`[Contact] Email notification could not be queued: ${error.message}`);
    return { created: false, error: true };
  }
}

export async function submitContactMessage(input, userId) {
  const referenceNumber = await createUniqueReference();
  const message = await ContactMessage.create({
    ...(userId ? { userId } : {}),
    name: escapeSafeText(input.name),
    email: input.email,
    subject: input.subject,
    ...(input.bookingReference
      ? { bookingReference: escapeSafeText(input.bookingReference) }
      : {}),
    message: escapeSafeText(input.message),
    referenceNumber,
    status: "NEW",
  });

  const customerTemplate = renderEmailTemplate({
    heading: "We received your EventBook support request",
    intro: "Your support request has been received. Our support team will review it.",
    details: [
      { label: "Contact reference", value: referenceNumber },
      { label: "Subject", value: input.subject },
    ],
  });
  await enqueueSafely({
    idempotencyKey: `contact-ack-${message.id}`,
    recipient: input.email,
    subject: `EventBook support received - ${referenceNumber}`,
    ...customerTemplate,
  });

  const recipients = env.supportEmails.length
    ? env.supportEmails
    : env.adminNotificationEmails;
  for (const recipient of recipients) {
    const adminTemplate = renderEmailTemplate({
      heading: "New customer support request",
      intro: "A customer submitted a new EventBook support request.",
      details: [
        { label: "Contact reference", value: referenceNumber },
        { label: "Customer", value: input.name },
        { label: "Email", value: input.email },
        { label: "Subject", value: input.subject },
        ...(input.bookingReference
          ? [{ label: "Booking reference", value: input.bookingReference }]
          : []),
        { label: "Message", value: input.message },
      ],
    });
    await enqueueSafely({
      idempotencyKey: `contact-admin-${message.id}-${recipient}`,
      recipient,
      subject: `New support request - ${referenceNumber}`,
      ...adminTemplate,
    });
  }

  return message;
}

export async function listContactMessages({
  page = 1,
  limit = 20,
  search = "",
  status = "",
  subject = "",
}) {
  const filter = {};
  if (status) filter.status = status;
  if (subject) filter.subject = subject;
  if (search.trim()) {
    const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(escaped, "i");
    filter.$or = [
      { name: pattern },
      { email: pattern },
      { referenceNumber: pattern },
    ];
  }
  const skip = (page - 1) * limit;
  const [messages, total] = await Promise.all([
    ContactMessage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ContactMessage.countDocuments(filter),
  ]);
  const references = messages.map((item) => `contact-ack-${item._id}`);
  const emailLogs = references.length
    ? await EmailLog.find({ idempotencyKey: { $in: references } })
        .select("idempotencyKey status recipient")
        .lean()
    : [];
  const emailStatusByKey = new Map(
    emailLogs.map((log) => [log.idempotencyKey, log.status])
  );
  return {
    messages: messages.map((item) => ({
      ...item,
      id: item._id.toString(),
      emailStatus:
        emailStatusByKey.get(`contact-ack-${item._id.toString()}`) ||
        (env.emailEnabled ? "PENDING" : "DISABLED"),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getContactMessage(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  return ContactMessage.findById(id)
    .select("+updateIdempotencyKeys")
    .lean();
}

function supportStatusLabel(status) {
  return status === "IN_PROGRESS" ? "IN PROGRESS" : status;
}

export async function updateContactStatus(
  id,
  status,
  remark = "",
  admin,
  idempotencyKey = ""
) {
  if (!mongoose.isValidObjectId(id)) return { notFound: true };
  const existing = await ContactMessage.findById(id).select("+updateIdempotencyKeys");
  if (!existing) return { notFound: true };

  const cleanRemark = String(remark || "").trim();
  if (
    existing.status === status &&
    (!cleanRemark ||
      existing.remarks?.some(
        (item) =>
          item.message === cleanRemark &&
          item.adminId.toString() === admin._id.toString()
      ))
  ) {
    if (
      !cleanRemark ||
      existing.remarks?.some(
        (item) =>
          item.message === cleanRemark &&
          item.adminId.toString() === admin._id.toString()
      )
    ) {
      return { changed: false, message: existing };
    }
  }

  if (idempotencyKey && existing.updateIdempotencyKeys?.includes(idempotencyKey)) {
    return { changed: false, message: existing };
  }

  const statusChanged = existing.status !== status;
  const changedAt = new Date();
  const remarkId = cleanRemark ? crypto.randomUUID() : null;
  const adminId = admin._id;
  const adminName = String(admin.name || "Admin").trim() || "Admin";

  const filter = { _id: id };
  if (idempotencyKey) {
    filter.updateIdempotencyKeys = { $ne: idempotencyKey };
  }
  if (statusChanged) {
    filter.status = { $ne: status };
  }
  if (cleanRemark) {
    filter.remarks = {
      $not: {
        $elemMatch: {
          message: cleanRemark,
          adminId,
        },
      },
    };
  }

  const update = { $set: {} };
  if (statusChanged) {
    update.$set.status = status;
  }
  const pushes = {};
  if (cleanRemark) {
    pushes.remarks = {
      remarkId,
      message: cleanRemark,
      adminId,
      adminName,
      status,
      createdAt: changedAt,
    };
  }
  if (statusChanged) {
    pushes.statusHistory = {
      previousStatus: existing.status,
      newStatus: status,
      adminId,
      changedAt,
    };
  }
  if (idempotencyKey) {
    update.$push = { ...pushes, updateIdempotencyKeys: idempotencyKey };
  } else if (Object.keys(pushes).length) {
    update.$push = pushes;
  }
  if (Object.keys(update.$set).length === 0) delete update.$set;

  const updated = await ContactMessage.findOneAndUpdate(
    filter,
    update,
    { returnDocument: "after", runValidators: true }
  ).select("+updateIdempotencyKeys");

  if (!updated) {
    const latest = await ContactMessage.findById(id);
    return { changed: false, message: latest };
  }

  const emailKey = idempotencyKey
    ? `contact-update-${id}-${idempotencyKey}`
    : `contact-update-${id}-${remarkId || changedAt.toISOString()}`;
  const notification = await enqueueSafely({
    idempotencyKey: emailKey,
    recipient: updated.email,
    subject: "Update on Your EventBook Support Request",
    ...(await (async () => {
      const details = [
        { label: "Contact reference", value: updated.referenceNumber },
        { label: "Subject", value: updated.subject },
        { label: "Current status", value: supportStatusLabel(updated.status) },
      ];
      if (cleanRemark) {
        details.push({ label: "Message from our support team", value: cleanRemark });
      }
      details.push({
        label: "Update date and time",
        value: new Intl.DateTimeFormat("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        }).format(changedAt),
      });
      return renderEmailTemplate({
        heading: "EventBook support request update",
        intro: cleanRemark
          ? `Hello ${updated.name}, there is an update on your EventBook support request.`
          : `Hello ${updated.name}, your EventBook support request has been updated.`,
        details,
      });
    })()),
  });

  return {
    changed: true,
    message: updated,
    notificationQueueStatus: notification.created
      ? "PENDING"
      : notification.disabled
        ? "DISABLED"
        : "QUEUED",
  };
}
