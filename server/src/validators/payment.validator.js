import mongoose from "mongoose";
import { isPositiveInteger } from "../utils/schema-validators.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateCheckoutInput(body) {
  if (!isRecord(body)) {
    return { error: "Checkout details are required" };
  }
  if (typeof body.eventId !== "string" || body.eventId.trim() === "") {
    return { error: "eventId is required" };
  }
  if (!mongoose.isObjectIdOrHexString(body.eventId)) {
    return { error: "eventId must be a valid event ID" };
  }
  if (!isPositiveInteger(body.tickets)) {
    return { error: "tickets must be a positive integer" };
  }
  if (body.tickets > 10) {
    return { error: "You can book a maximum of 10 tickets per event." };
  }
  if (
    body.paymentMethod !== undefined &&
    body.paymentMethod !== "RAZORPAY"
  ) {
    return { error: "paymentMethod must be RAZORPAY" };
  }
  if (body.idempotencyKey !== undefined &&
      (typeof body.idempotencyKey !== "string" ||
       body.idempotencyKey.trim() === "" ||
       body.idempotencyKey.length > 128)) {
    return { error: "idempotencyKey must contain 1 to 128 characters" };
  }

  return {
    value: {
      eventId: body.eventId,
      tickets: body.tickets,
      idempotencyKey: body.idempotencyKey?.trim(),
    },
  };
}

export function validateVerifyInput(body) {
  if (!isRecord(body)) {
    return { error: "Payment verification details are required" };
  }
  if (typeof body.razorpay_order_id !== "string" || !body.razorpay_order_id.trim()) {
    return { error: "razorpay_order_id is required" };
  }
  if (typeof body.razorpay_payment_id !== "string" || !body.razorpay_payment_id.trim()) {
    return { error: "razorpay_payment_id is required" };
  }
  if (typeof body.razorpay_signature !== "string" || !body.razorpay_signature.trim()) {
    return { error: "razorpay_signature is required" };
  }
  if (body.idempotencyKey !== undefined &&
      (typeof body.idempotencyKey !== "string" ||
       body.idempotencyKey.trim() === "" ||
       body.idempotencyKey.length > 128)) {
    return { error: "idempotencyKey must contain 1 to 128 characters" };
  }
  return {
    value: {
      razorpayOrderId: body.razorpay_order_id.trim(),
      razorpayPaymentId: body.razorpay_payment_id.trim(),
      razorpaySignature: body.razorpay_signature.trim(),
      idempotencyKey: body.idempotencyKey?.trim(),
    },
  };
}

export function isValidPaymentId(id) {
  return typeof id === "string" && mongoose.isObjectIdOrHexString(id);
}
