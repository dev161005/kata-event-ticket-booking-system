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

export async function listEvents({ page, limit, skip }) {
  const [events, total] = await Promise.all([
    Event.find(visibleEventFilter)
      .sort({ eventDate: 1, _id: 1 })
      .skip(skip)
      .limit(limit),
    Event.countDocuments(visibleEventFilter),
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
