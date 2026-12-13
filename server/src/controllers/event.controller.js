import {
  addEventSeats,
  archiveEvent,
  createEvent,
  getEventById,
  listEvents,
  updateEvent,
} from "../services/event.service.js";
import {
  isValidEventId,
  validateCreateEventInput,
  validateEventSearchQuery,
  validateSeatQuantity,
  validateUpdateEventInput,
} from "../validators/event.validator.js";
import { findEventImage } from "../services/event-image.service.js";
import Event from "../models/event.model.js";
import { deleteEventImage } from "../services/cloudinary-image-storage.service.js";

function respondError(response, status, message) {
  return response.status(status).json({ success: false, message });
}

function respondInternalError(response, logMessage) {
  console.error(logMessage);
  return respondError(response, 500, "Internal server error");
}

function validateId(req, res) {
  if (!isValidEventId(req.params.id)) {
    respondError(res, 400, "Invalid event ID");
    return null;
  }
  return req.params.id;
}

async function cleanupUnreferencedUpload(imagePublicId, imageSource) {
  if (imageSource !== "cloudinary" || typeof imagePublicId !== "string") return;
  try {
    if (await Event.exists({ imagePublicId })) return;
    await deleteEventImage(imagePublicId);
  } catch (error) {
    console.error("Unreferenced Cloudinary event image cleanup failed", error.message);
  }
}

export async function create(req, res) {
  const validation = validateCreateEventInput(req.body);
  if (validation.error) {
    await cleanupUnreferencedUpload(req.body?.imagePublicId, req.body?.imageSource);
    return respondError(res, 400, validation.error);
  }
  try {
    const result = await createEvent(validation.value, req.user._id);
    if (result.conflict) {
      await cleanupUnreferencedUpload(validation.value.imagePublicId, validation.value.imageSource);
      return respondError(res, 409, "An event with this eventCode already exists");
    }
    return res.status(201).json({ success: true, event: result.event });
  } catch (error) {
    await cleanupUnreferencedUpload(validation.value.imagePublicId, validation.value.imageSource);
    return respondInternalError(res, `Event creation failed: ${error?.message || "unknown error"}`);
  }
}

export async function searchImage(req, res) {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const category = typeof req.body?.category === "string" ? req.body.category.trim() : "";
  const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
  if (!name || !category) {
    return respondError(res, 400, "name and category are required");
  }
  const image = await findEventImage({ name, category, description });
  return res.status(200).json({ success: true, image });
}

export async function deleteUploadedImage(req, res, next) {
  const imagePublicId = req.body?.imagePublicId;
  if (typeof imagePublicId !== "string" || imagePublicId.trim() === "") {
    return respondError(res, 400, "A Cloudinary image public ID is required");
  }
  try {
    if (await Event.exists({ imagePublicId })) {
      return respondError(res, 409, "The image is still associated with an event");
    }
    const deleted = await deleteEventImage(imagePublicId);
    if (!deleted) {
      return respondError(res, 400, "Image public ID is not managed by Cloudinary storage");
    }
    return res.status(200).json({ success: true, deleted: true });
  } catch (error) {
    return next(error);
  }
}

export async function list(req, res) {
  const validation = validateEventSearchQuery(req.query);
  if (validation.error) {
    return respondError(res, 400, validation.error);
  }

  try {
    const { events, total } = await listEvents(validation.value);
    return res.status(200).json({
      success: true,
      events,
      pagination: {
        page: validation.value.page,
        limit: validation.value.limit,
        total,
        totalPages: Math.ceil(total / validation.value.limit),
      },
    });
  } catch {
    return respondInternalError(res, "Event listing failed");
  }
}

export async function getById(req, res) {
  const id = validateId(req, res);
  if (!id) {
    return undefined;
  }

  try {
    const event = await getEventById(id);
    if (!event) {
      return respondError(res, 404, "Event not found");
    }
    return res.status(200).json({ success: true, event });
  } catch {
    return respondInternalError(res, "Event retrieval failed");
  }
}

export async function update(req, res) {
  const id = validateId(req, res);
  if (!id) {
    return undefined;
  }
  const validation = validateUpdateEventInput(req.body);
  if (validation.error) {
    await cleanupUnreferencedUpload(req.body?.imagePublicId, req.body?.imageSource);
    return respondError(res, 400, validation.error);
  }

  try {
    const result = await updateEvent(id, validation.value);
    if (result.notFound) {
      await cleanupUnreferencedUpload(validation.value.imagePublicId, validation.value.imageSource);
      return respondError(res, 404, "Event not found");
    }
    if (result.archived) {
      await cleanupUnreferencedUpload(validation.value.imagePublicId, validation.value.imageSource);
      return respondError(res, 409, "Archived events cannot be updated");
    }
    return res.status(200).json({ success: true, event: result.event });
  } catch {
    await cleanupUnreferencedUpload(validation.value.imagePublicId, validation.value.imageSource);
    return respondInternalError(res, "Event update failed");
  }
}

export async function remove(req, res) {
  const id = validateId(req, res);
  if (!id) {
    return undefined;
  }

  try {
    const result = await archiveEvent(id);
    if (result.notFound) {
      return respondError(res, 404, "Event not found");
    }
    return res.status(200).json({ success: true, event: result.event });
  } catch {
    return respondInternalError(res, "Event archival failed");
  }
}

export async function addSeats(req, res) {
  const id = validateId(req, res);
  if (!id) {
    return undefined;
  }
  const validation = validateSeatQuantity(req.body);
  if (validation.error) {
    return respondError(res, 400, validation.error);
  }

  try {
    const result = await addEventSeats(id, validation.value);
    if (result.notFound) {
      return respondError(res, 404, "Event not found");
    }
    if (result.archived) {
      return respondError(res, 409, "Cannot add seats to an archived event");
    }
    if (result.capacityExceeded) {
      return respondError(res, 409, "Event seat capacity limit exceeded");
    }
    return res.status(200).json({ success: true, event: result.event });
  } catch {
    return respondInternalError(res, "Adding event seats failed");
  }
}
