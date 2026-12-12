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
  return ContactMessage.findById(id).lean();
}

export async function updateContactStatus(id, status) {
  if (!mongoose.isValidObjectId(id)) return { notFound: true };
  const message = await ContactMessage.findByIdAndUpdate(
    id,
    { $set: { status } },
    { returnDocument: "after", runValidators: true }
  );
  return message ? { message } : { notFound: true };
}
