import mongoose from "mongoose";
import { isPositiveInteger } from "../utils/schema-validators.js";

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function validateCreateBookingInput(body) {
  if (!isRecord(body)) {
    return { error: "Booking details are required" };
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

  return {
    value: {
      eventId: body.eventId,
      tickets: body.tickets,
    },
  };
}

export function isValidBookingId(id) {
  return typeof id === "string" && mongoose.isObjectIdOrHexString(id);
}
