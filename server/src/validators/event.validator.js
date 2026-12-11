import mongoose from "mongoose";
import {
  isNonNegativeInteger,
  isPositiveInteger,
} from "../utils/schema-validators.js";

const requiredStringFields = [
  "eventCode",
  "name",
  "description",
  "venue",
  "category",
];
const updatableFields = [
  "name",
  "description",
  "venue",
  "category",
  "eventDate",
  "price",
];
const immutableFields = [
  "eventCode",
  "totalSeats",
  "availableSeats",
  "createdBy",
  "isArchived",
  "archivedAt",
  "_id",
  "__v",
  "createdAt",
  "updatedAt",
];

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseFutureDate(value) {
  if (typeof value !== "string" || value.trim() === "") {
    return { error: "eventDate is required" };
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { error: "eventDate must be a valid date" };
  }
  if (date.getTime() <= Date.now()) {
    return { error: "eventDate must be in the future" };
  }

  return { value: date };
}

function parsePrice(value) {
  if (!isNonNegativeInteger(value)) {
    return {
      error: "price must be a non-negative integer amount in paise",
    };
  }

  return { value };
}

export function isValidEventId(id) {
  return typeof id === "string" && mongoose.isObjectIdOrHexString(id);
}

export function validateCreateEventInput(body) {
  if (!isRecord(body)) {
    return { error: "Event details are required" };
  }

  const event = {};
  for (const field of requiredStringFields) {
    if (typeof body[field] !== "string" || body[field].trim() === "") {
      return { error: `${field} is required` };
    }
    event[field] = body[field].trim();
  }

  const eventDate = parseFutureDate(body.eventDate);
  if (eventDate.error) {
    return { error: eventDate.error };
  }
  const price = parsePrice(body.price);
  if (price.error) {
    return { error: price.error };
  }
  if (!isPositiveInteger(body.totalSeats)) {
    return { error: "totalSeats must be a positive integer" };
  }

  return {
    value: {
      ...event,
      eventDate: eventDate.value,
      price: price.value,
      totalSeats: body.totalSeats,
    },
  };
}

export function validateUpdateEventInput(body) {
  if (!isRecord(body)) {
    return { error: "Event update details are required" };
  }

  const fields = Object.keys(body);
  if (fields.length === 0) {
    return { error: "At least one event field must be provided" };
  }
  if (
    fields.some(
      (field) =>
        immutableFields.includes(field) || !updatableFields.includes(field)
    )
  ) {
    return { error: "One or more event fields cannot be updated" };
  }

  const update = {};
  for (const field of fields) {
    if (["name", "description", "venue", "category"].includes(field)) {
      if (typeof body[field] !== "string" || body[field].trim() === "") {
        return { error: `${field} must be a non-empty string` };
      }
      update[field] = body[field].trim();
    } else if (field === "eventDate") {
      const eventDate = parseFutureDate(body.eventDate);
      if (eventDate.error) {
        return { error: eventDate.error };
      }
      update.eventDate = eventDate.value;
    } else if (field === "price") {
      const price = parsePrice(body.price);
      if (price.error) {
        return { error: price.error };
      }
      update.price = price.value;
    }
  }

  return { value: update };
}

function parsePositiveQueryInteger(value, defaultValue, maximum) {
  if (value === undefined) {
    return { value: defaultValue };
  }
  if (
    typeof value !== "string" ||
    !/^[1-9]\d*$/.test(value) ||
    !Number.isSafeInteger(Number(value)) ||
    Number(value) > maximum
  ) {
    return { error: "Pagination values must be positive integers within limits" };
  }

  return { value: Number(value) };
}

export function validatePaginationQuery(query) {
  const page = parsePositiveQueryInteger(query.page, 1, 1_000_000);
  if (page.error) {
    return { error: page.error };
  }
  const limit = parsePositiveQueryInteger(query.limit, 20, 100);
  if (limit.error) {
    return { error: limit.error };
  }

  return {
    value: {
      page: page.value,
      limit: limit.value,
      skip: (page.value - 1) * limit.value,
    },
  };
}

export function validateSeatQuantity(body) {
  if (!isRecord(body) || !isPositiveInteger(body.quantity)) {
    return { error: "quantity must be a positive integer" };
  }

  return { value: body.quantity };
}
