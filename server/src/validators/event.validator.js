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

const supportedSearchParameters = new Set([
  "search",
  "venue",
  "category",
  "startDate",
  "endDate",
  "minPrice",
  "maxPrice",
  "sortBy",
  "order",
  "page",
  "limit",
]);

function parseSearchText(value, parameter) {
  if (value === undefined) {
    return { value: undefined };
  }
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.trim().length > 100
  ) {
    return {
      error: `${parameter} must be a non-empty string of at most 100 characters`,
    };
  }
  return { value: value.trim() };
}

function parseIsoDate(value, parameter, endOfDay = false) {
  if (value === undefined) {
    return { value: undefined };
  }
  if (typeof value !== "string" || value.trim() === "") {
    return { error: `Invalid ${parameter}` };
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(
      `${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
    );
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      return { error: `Invalid ${parameter}` };
    }
    return { value: date };
  }

  const isoDateTime =
    /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})$/;
  const match = isoDateTime.exec(value);
  if (!match) {
    return { error: `Invalid ${parameter}` };
  }
  const [, datePart, hour, minute, second = "0", ,] = match;
  const dateCheck = new Date(`${datePart}T00:00:00.000Z`);
  if (
    Number.isNaN(dateCheck.getTime()) ||
    dateCheck.toISOString().slice(0, 10) !== datePart ||
    Number(hour) > 23 ||
    Number(minute) > 59 ||
    Number(second) > 59
  ) {
    return { error: `Invalid ${parameter}` };
  }
  if (match[6] !== "Z") {
    const offset = match[6].replace(":", "");
    const offsetHours = Number(offset.slice(1, 3));
    const offsetMinutes = Number(offset.slice(3, 5));
    if (
      offsetHours > 14 ||
      offsetMinutes > 59 ||
      (offsetHours === 14 && offsetMinutes !== 0)
    ) {
      return { error: `Invalid ${parameter}` };
    }
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { error: `Invalid ${parameter}` };
  }
  return { value: date };
}

function parsePriceQuery(value, parameter) {
  if (value === undefined) {
    return { value: undefined };
  }
  if (
    typeof value !== "string" ||
    !/^\d+$/.test(value) ||
    !Number.isSafeInteger(Number(value))
  ) {
    return { error: `${parameter} must be a non-negative safe integer` };
  }
  return { value: Number(value) };
}

export function validateEventSearchQuery(query) {
  if (!isRecord(query)) {
    return { error: "Search parameters are invalid" };
  }

  const unsupported = Object.keys(query).filter(
    (parameter) => !supportedSearchParameters.has(parameter)
  );
  if (unsupported.length > 0) {
    return { error: `Unsupported query parameter: ${unsupported[0]}` };
  }

  const pagination = validatePaginationQuery(query);
  if (pagination.error) {
    return { error: pagination.error };
  }

  const search = parseSearchText(query.search, "search");
  if (search.error) return { error: search.error };
  const venue = parseSearchText(query.venue, "venue");
  if (venue.error) return { error: venue.error };
  const category = parseSearchText(query.category, "category");
  if (category.error) return { error: category.error };

  const startDate = parseIsoDate(query.startDate, "startDate", false);
  if (startDate.error) return { error: startDate.error };
  const endDate = parseIsoDate(query.endDate, "endDate", true);
  if (endDate.error) return { error: endDate.error };
  if (
    startDate.value &&
    endDate.value &&
    startDate.value.getTime() > endDate.value.getTime()
  ) {
    return { error: "startDate cannot be later than endDate" };
  }

  const minPrice = parsePriceQuery(query.minPrice, "minPrice");
  if (minPrice.error) return { error: minPrice.error };
  const maxPrice = parsePriceQuery(query.maxPrice, "maxPrice");
  if (maxPrice.error) return { error: maxPrice.error };
  if (
    minPrice.value !== undefined &&
    maxPrice.value !== undefined &&
    minPrice.value > maxPrice.value
  ) {
    return { error: "minPrice cannot be greater than maxPrice" };
  }

  if (
    query.sortBy !== undefined &&
    !["date", "price", "name"].includes(query.sortBy)
  ) {
    return { error: "sortBy must be one of date, price, name" };
  }
  if (query.order !== undefined && !["asc", "desc"].includes(query.order)) {
    return { error: "order must be asc or desc" };
  }

  return {
    value: {
      ...pagination.value,
      search: search.value,
      venue: venue.value,
      category: category.value,
      startDate: startDate.value,
      endDate: endDate.value,
      minPrice: minPrice.value,
      maxPrice: maxPrice.value,
      sortBy: query.sortBy || "date",
      order: query.order || "asc",
    },
  };
}

export function validateSeatQuantity(body) {
  if (!isRecord(body) || !isPositiveInteger(body.quantity)) {
    return { error: "quantity must be a positive integer" };
  }

  return { value: body.quantity };
}
