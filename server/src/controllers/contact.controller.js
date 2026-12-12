import {
  getContactMessage,
  listContactMessages,
  submitContactMessage,
  updateContactStatus,
  CONTACT_SUBJECTS,
} from "../services/contact.service.js";
import { validateContactInput } from "../validators/contact.validator.js";
import mongoose from "mongoose";
import { env } from "../config/env.js";

export function getPublicConfig(_req, res) {
  return res.status(200).json({
    success: true,
    supportEmail: env.supportEmails[0] || env.adminNotificationEmails[0] || "",
    supportHours: env.supportHours,
    businessLocation: env.businessLocation,
  });
}

function respondError(res, status, message, extra = {}) {
  return res.status(status).json({ success: false, message, ...extra });
}

export async function submit(req, res) {
  const validation = validateContactInput(req.body);
  if (validation.error) {
    return respondError(res, 400, validation.error, { errors: validation.errors });
  }
  try {
    const message = await submitContactMessage(
      validation.value,
      req.user?._id?.toString()
    );
    return res.status(201).json({
      success: true,
      message: "Your support request was received.",
      referenceNumber: message.referenceNumber,
    });
  } catch (error) {
    console.error(`Contact submission failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "We could not submit your support request. Please try again.");
  }
}

export async function listAdmin(req, res) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return respondError(res, 400, "Invalid pagination values");
  }
  const status = typeof req.query.status === "string" ? req.query.status.trim() : "";
  const subject = typeof req.query.subject === "string" ? req.query.subject.trim() : "";
  if (status && !["NEW", "IN_PROGRESS", "RESOLVED"].includes(status)) {
    return respondError(res, 400, "Invalid status filter");
  }
  if (subject && !CONTACT_SUBJECTS.includes(subject)) {
    return respondError(res, 400, "Invalid subject filter");
  }
  try {
    const result = await listContactMessages({
      page,
      limit,
      search: typeof req.query.search === "string" ? req.query.search : "",
      status,
      subject,
    });
    return res.status(200).json({ success: true, ...result });
  } catch {
    console.error("Contact message listing failed");
    return respondError(res, 500, "Unable to load contact messages");
  }
}

export async function getAdmin(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return respondError(res, 400, "Invalid contact message ID");
  }
  try {
    const message = await getContactMessage(req.params.id);
    if (!message) return respondError(res, 404, "Contact message not found");
    return res.status(200).json({ success: true, message });
  } catch {
    console.error("Contact message retrieval failed");
    return respondError(res, 500, "Unable to load the contact message");
  }
}

export async function updateStatus(req, res) {
  const status = typeof req.body?.status === "string" ? req.body.status.trim() : "";
  if (!["NEW", "IN_PROGRESS", "RESOLVED"].includes(status)) {
    return respondError(res, 400, "Status must be NEW, IN_PROGRESS, or RESOLVED");
  }
  const remark = typeof req.body?.remark === "string" ? req.body.remark.trim() : "";
  if (remark.length > 2000) {
    return respondError(res, 400, "Remark must be 2000 characters or fewer");
  }
  const idempotencyKey =
    typeof req.body?.idempotencyKey === "string"
      ? req.body.idempotencyKey.trim()
      : "";
  if (idempotencyKey.length > 128) {
    return respondError(res, 400, "Idempotency key must be 128 characters or fewer");
  }
  if (!mongoose.isValidObjectId(req.params.id)) {
    return respondError(res, 400, "Invalid contact message ID");
  }
  try {
    const result = await updateContactStatus(
      req.params.id,
      status,
      remark,
      req.user,
      idempotencyKey
    );
    if (result.notFound) return respondError(res, 404, "Contact message not found");
    return res.status(200).json({
      success: true,
      changed: result.changed,
      message: result.message,
      notificationQueueStatus: result.notificationQueueStatus,
    });
  } catch {
    console.error("Contact message status update failed");
    return respondError(res, 500, "Unable to update contact message status");
  }
}
