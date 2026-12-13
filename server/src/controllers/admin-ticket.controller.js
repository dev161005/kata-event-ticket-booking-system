import mongoose from "mongoose";
import { listAdminTickets } from "../services/ticket.service.js";

function respondError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

export async function list(req, res) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 50);
  const { eventId, search = "", status = "" } = req.query;
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return respondError(res, 400, "Invalid pagination values");
  }
  if (eventId && !mongoose.isValidObjectId(eventId)) {
    return respondError(res, 400, "Invalid event ID");
  }
  if (typeof search !== "string" || search.length > 50) {
    return respondError(res, 400, "Invalid ticket-code search");
  }
  if (typeof status !== "string" || !["", "VALID", "CHECKED_IN", "CANCELLED"].includes(status)) {
    return respondError(res, 400, "Invalid ticket status");
  }

  try {
    const result = await listAdminTickets({
      eventId,
      search: search.trim(),
      status,
      skip: (page - 1) * limit,
      limit,
    });
    return res.status(200).json({
      success: true,
      ...result,
      pagination: {
        page,
        limit,
        total: result.total,
        totalPages: Math.ceil(result.total / limit),
      },
    });
  } catch (error) {
    console.error(`Admin ticket listing failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to load tickets");
  }
}
