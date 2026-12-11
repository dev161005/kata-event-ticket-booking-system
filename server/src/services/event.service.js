import Event from "../models/event.model.js";

const visibleEventFilter = { isArchived: { $ne: true } };

export async function createEvent(eventData, adminId) {
  try {
    const event = await Event.create({
      ...eventData,
      availableSeats: eventData.totalSeats,
      createdBy: adminId,
    });
    return { event };
  } catch (error) {
    if (error?.code === 11000) {
      return { conflict: true };
    }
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
}) {
  const filter = { ...visibleEventFilter };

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
  const sortDirection = order === "desc" ? -1 : 1;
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
  const event = await Event.findOneAndUpdate(
    { _id: id, ...visibleEventFilter },
    { $set: update },
    { returnDocument: "after", runValidators: true }
  );
  if (event) {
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
