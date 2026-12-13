import mongoose from "mongoose";
import {
  isNonNegativeInteger,
  isPositiveInteger,
} from "../utils/schema-validators.js";

const requiredStringFields = [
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
  "endDate",
  "price",
  "imageUrl",
  "imagePublicId",
  "imageAlt",
  "imageSource",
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

function parseImageUrl(value, field = "imageUrl", allowEmpty = false) {
  if (value === undefined) return { value: undefined };
  if (allowEmpty && typeof value === "string" && value.trim() === "") {
    return { value: "" };
  }
  if (typeof value !== "string" || value.trim() === "") {
    return { error: `${field} must be a valid image URL` };
  }
  const url = value.trim();
  if (url.startsWith("/images/")) return { value: url };
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return { value: url };
    }
  } catch {
    // Invalid URL.
  }
  return { error: `${field} must be a valid HTTP or HTTPS image URL` };
}

function parseImagePublicId(value, allowEmpty = false) {
  if (value === undefined) return { value: undefined };
  if (allowEmpty && typeof value === "string" && value.trim() === "") {
    return { value: "" };
  }
  if (
    typeof value !== "string"
    || value.trim().length > 300
    || !/^eventbook\/(?:events|users|other)\/[a-zA-Z0-9_-]+$/.test(value.trim())
  ) {
    return { error: "imagePublicId must be a valid managed Cloudinary image ID" };
  }
  return { value: value.trim() };
}

export function isValidEventId(id) {
  return typeof id === "string" && mongoose.isObjectIdOrHexString(id);
}

export function validateCreateEventInput(body) {
  if (!isRecord(body)) {
    return { error: "Event details are required" };
  }

  const event = {};
  if (body.eventCode !== undefined) {
    if (typeof body.eventCode !== "string" || body.eventCode.trim() === "") {
      return { error: "eventCode must be a non-empty string" };
    }
    event.eventCode = body.eventCode.trim();
  }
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
  let endDate;
  if (body.endDate !== undefined) {
    if (typeof body.endDate !== "string" || body.endDate.trim() === "") {
      return { error: "endDate must be a valid date" };
    }
    const parsedEndDate = new Date(body.endDate);
    if (Number.isNaN(parsedEndDate.getTime()) || parsedEndDate <= eventDate.value) {
      return { error: "endDate must be later than eventDate" };
    }
    endDate = parsedEndDate;
  }
  const price = parsePrice(body.price);
  if (price.error) {
    return { error: price.error };
  }
  if (!isPositiveInteger(body.totalSeats)) {
    return { error: "totalSeats must be a positive integer" };
  }
  const imageUrl = parseImageUrl(body.imageUrl, "imageUrl", true);
  if (imageUrl.error) return { error: imageUrl.error };
  const imagePublicId = parseImagePublicId(body.imagePublicId, true);
  if (imagePublicId.error) return { error: imagePublicId.error };
  if (body.imageAlt !== undefined && (typeof body.imageAlt !== "string" || body.imageAlt.trim().length > 300)) {
    return { error: "imageAlt must be a string of at most 300 characters" };
  }
  if (body.imageSource !== undefined && (typeof body.imageSource !== "string" || body.imageSource.trim().length > 1000)) {
    return { error: "imageSource must be a string of at most 1000 characters" };
  }

  return {
    value: {
      ...event,
      eventDate: eventDate.value,
      ...(endDate ? { endDate } : {}),
      price: price.value,
      totalSeats: body.totalSeats,
      ...(imageUrl.value ? { imageUrl: imageUrl.value } : {}),
      ...(imagePublicId.value !== undefined ? { imagePublicId: imagePublicId.value } : {}),
      ...(typeof body.imageAlt === "string" ? { imageAlt: body.imageAlt.trim() } : {}),
      ...(typeof body.imageSource === "string" ? { imageSource: body.imageSource.trim() } : {}),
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
    } else if (field === "endDate") {
      if (typeof body.endDate !== "string" || body.endDate.trim() === "") {
        return { error: "endDate must be a valid date" };
      }
      const parsedEndDate = new Date(body.endDate);
      const startDate = update.eventDate || undefined;
      if (Number.isNaN(parsedEndDate.getTime())) {
        return { error: "endDate must be a valid date" };
      }
      if (startDate && parsedEndDate <= startDate) {
        return { error: "endDate must be later than eventDate" };
      }
      update.endDate = parsedEndDate;
    } else if (field === "price") {
      const price = parsePrice(body.price);
      if (price.error) {
        return { error: price.error };
      }
      update.price = price.value;
    } else if (field === "imageUrl") {
      const imageUrl = parseImageUrl(body.imageUrl, "imageUrl", true);
      if (imageUrl.error) return { error: imageUrl.error };
      update.imageUrl = imageUrl.value;
    } else if (field === "imagePublicId") {
      const imagePublicId = parseImagePublicId(body.imagePublicId, true);
      if (imagePublicId.error) return { error: imagePublicId.error };
      update.imagePublicId = imagePublicId.value;
    } else if (field === "imageAlt") {
      if (typeof body.imageAlt !== "string" || body.imageAlt.trim().length > 300) {
        return { error: "imageAlt must be a string of at most 300 characters" };
      }
      update.imageAlt = body.imageAlt.trim();
    } else if (field === "imageSource") {
      if (typeof body.imageSource !== "string" || body.imageSource.trim().length > 1000) {
        return { error: "imageSource must be a string of at most 1000 characters" };
      }
      update.imageSource = body.imageSource.trim();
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
  "section",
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
  if (
    query.section !== undefined &&
    !["upcoming", "past"].includes(query.section)
  ) {
    return { error: "section must be upcoming or past" };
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
      section: query.section,
    },
  };
}

export function validateSeatQuantity(body) {
  if (!isRecord(body) || !isPositiveInteger(body.quantity)) {
    return { error: "quantity must be a positive integer" };
  }

  return { value: body.quantity };
}
