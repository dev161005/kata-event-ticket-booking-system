import crypto from "node:crypto";
import Event from "../models/event.model.js";
import { findEventImage, getCategoryFallback, isValidImageUrl } from "./event-image.service.js";
import { removeUploadedEventImage } from "../middleware/event-image-upload.js";

const visibleEventFilter = { isArchived: { $ne: true } };

export async function createEvent(eventData, adminId) {
  const createOnce = async (eventCode) => {
    let image = null;
    if (!isValidImageUrl(eventData.imageUrl)) {
      image = process.env.VITEST
        ? {
            imageUrl: getCategoryFallback(eventData.category),
            imageAlt: `${eventData.name} - ${eventData.category}`,
            imageSource: "local-category-fallback",
          }
        : await findEventImage(eventData);
    } else {
      image = {
        imageUrl: eventData.imageUrl,
        imageAlt: eventData.imageAlt || `${eventData.name} - ${eventData.category}`,
        imageSource: eventData.imageSource || "manual",
      };
    }
    const event = await Event.create({
      ...eventData,
      eventCode,
      ...image,
      availableSeats: eventData.totalSeats,
      createdBy: adminId,
    });
    return { event };
  };

  try {
    if (eventData.eventCode) {
      return { event: (await createOnce(eventData.eventCode)).event };
    }
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = `EVT-${crypto.randomBytes(6).toString("hex").toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      try {
        return await createOnce(code);
      } catch (error) {
        if (error?.code !== 11000) throw error;
      }
    }
    return { conflict: true };
  } catch (error) {
    if (error?.code === 11000) return { conflict: true };
    console.error("Event image or persistence setup failed", error);
    throw error;
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildEventFilter({
  search,
  venue,
  category,
  startDate,
  endDate,
  minPrice,
  maxPrice,
  section,
}) {
  const filter = { ...visibleEventFilter };
  const now = new Date();
  if (section === "upcoming") {
    filter.$or = [
      { eventDate: { $gt: now } },
      { endDate: { $gt: now } },
    ];
  } else if (section === "past") {
    filter.$and = [
      {
        $or: [
          { endDate: { $lte: now } },
          { endDate: { $exists: false }, eventDate: { $lte: now } },
        ],
      },
    ];
  }

  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: "i" };
  }
  if (venue) {
    filter.venue = { $regex: escapeRegex(venue), $options: "i" };
  }
  if (category) {
    filter.category = {
      $regex: `^${escapeRegex(category)}$`,
      $options: "i",
    };
  }
  if (startDate || endDate) {
    filter.eventDate = {};
    if (startDate) filter.eventDate.$gte = startDate;
    if (endDate) filter.eventDate.$lte = endDate;
  }
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }

  return filter;
}

export async function listEvents({
  page,
  limit,
  skip,
  sortBy = "date",
  order = "asc",
  ...filters
}) {
  const filter = buildEventFilter(filters);
  const sortFields = {
    date: "eventDate",
    price: "price",
    name: "name",
  };
  const sortDirection =
    filters.section === "past" && sortBy === "date"
      ? -1
      : order === "desc"
        ? -1
        : 1;
  const sort = {
    [sortFields[sortBy]]: sortDirection,
    _id: 1,
  };

  const [events, total] = await Promise.all([
    Event.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Event.countDocuments(filter),
  ]);

  return { events, total };
}

export function getEventById(id) {
  return Event.findOne({ _id: id, ...visibleEventFilter });
}

export async function updateEvent(id, update) {
  const current = await Event.findOne({ _id: id, ...visibleEventFilter });
  if (current && !isValidImageUrl(update.imageUrl) && !isValidImageUrl(current.imageUrl)) {
    const merged = { ...current.toObject(), ...update };
    const image = process.env.VITEST
      ? {
          imageUrl: getCategoryFallback(merged.category),
          imageAlt: `${merged.name} - ${merged.category}`,
          imageSource: "local-category-fallback",
        }
      : await findEventImage(merged);
    update = { ...update, ...image };
  }
  const event = await Event.findOneAndUpdate(
    { _id: id, ...visibleEventFilter },
    { $set: update },
    { returnDocument: "after", runValidators: true }
  );
  if (event) {
    if (
      current?.imageUrl &&
      update.imageUrl &&
      update.imageUrl !== current.imageUrl
    ) {
      removeUploadedEventImage(current.imageUrl);
    }
    return { event };
  }

  const existing = await Event.findById(id);
  return existing ? { archived: true } : { notFound: true };
}

export async function archiveEvent(id) {
  const event = await Event.findOneAndUpdate(
    { _id: id, ...visibleEventFilter },
    { $set: { isArchived: true, archivedAt: new Date() } },
    { returnDocument: "after", runValidators: true }
  );
  if (event) {
    return { event };
  }

  const existing = await Event.findById(id);
  return existing ? { event: existing } : { notFound: true };
}

export async function addEventSeats(id, quantity) {
  const maxIncrement = Number.MAX_SAFE_INTEGER - quantity;
  const event = await Event.findOneAndUpdate(
    {
      _id: id,
      ...visibleEventFilter,
      totalSeats: { $lte: maxIncrement },
      availableSeats: { $lte: maxIncrement },
    },
    { $inc: { totalSeats: quantity, availableSeats: quantity } },
    { returnDocument: "after", runValidators: true }
  );
  if (event) {
    return { event };
  }

  const existing = await Event.findById(id);
  if (!existing) {
    return { notFound: true };
  }
  if (existing.isArchived) {
    return { archived: true };
  }

  return { capacityExceeded: true };
}
