import mongoose from "mongoose";
import {
  cancelUserBooking,
  createBooking,
  getUserBooking,
  listUserBookings,
} from "../services/booking.service.js";
import { validatePaginationQuery } from "../validators/event.validator.js";
import {
  isValidBookingId,
  validateCreateBookingInput,
} from "../validators/booking.validator.js";
import { getUserTicketAllowance } from "../services/ticket-limit.service.js";

function respondError(response, status, message) {
  return response.status(status).json({ success: false, message });
}

function toBookingResponse(booking, event = booking.event) {
  const eventDetails = event && event._id ? event : null;
  const eventId = eventDetails?._id || booking.event;

  return {
    bookingId: booking._id.toString(),
    eventId: eventId?.toString() || null,
    eventName: eventDetails?.name || null,
    eventDate: eventDetails?.eventDate || null,
    venue: eventDetails?.venue || null,
    tickets: booking.tickets,
    pricePerTicket: booking.priceSnapshot,
    totalPrice: booking.totalPrice,
    bookingDate: booking.bookingDate,
    status: booking.status,
  };
}

function validateId(req, res) {
  if (!isValidBookingId(req.params.id)) {
    respondError(res, 400, "Invalid booking ID");
    return null;
  }
  return req.params.id;
}

export async function create(req, res) {
  const validation = validateCreateBookingInput(req.body);
  if (validation.error) {
    return respondError(res, 400, validation.error);
  }

  try {
    const result = await createBooking({
      ...validation.value,
      userId: req.user._id,
    });

    if (result.ticketLimitExceeded) {
      return respondError(res, 400, "You can book a maximum of 10 tickets per event.");
    }
    if (result.notFound) {
      return respondError(res, 404, "Event not found");
    }
    if (result.archived) {
      return respondError(res, 409, "Archived events cannot be booked");
    }
    if (result.started) {
      return respondError(res, 409, "Events that have started cannot be booked");
    }
    if (result.insufficientSeats) {
      return respondError(res, 409, "Insufficient available seats");
    }
    if (result.priceOverflow) {
      return respondError(res, 409, "Booking total exceeds the safe integer range");
    }
    if (result.conflict) {
      return respondError(res, 409, "Booking conflict; please try again");
    }

    const { booking, eventName } = result;
    return res.status(201).json({
      success: true,
      booking: {
        bookingId: booking._id.toString(),
        eventId: booking.event.toString(),
        eventName,
        tickets: booking.tickets,
        pricePerTicket: booking.priceSnapshot,
        totalPrice: booking.totalPrice,
        bookingDate: booking.bookingDate,
        status: booking.status,
      },
    });
  } catch {
    console.error("Booking creation failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function listMy(req, res) {
  const validation = validatePaginationQuery(req.query);
  if (validation.error) {
    return respondError(res, 400, validation.error);
  }

  try {
    const { bookings, total } = await listUserBookings(
      req.user._id,
      validation.value
    );
    return res.status(200).json({
      success: true,
      bookings: bookings.map((booking) => toBookingResponse(booking)),
      pagination: {
        page: validation.value.page,
        limit: validation.value.limit,
        total,
        totalPages: Math.ceil(total / validation.value.limit),
      },
    });
  } catch {
    console.error("Booking list retrieval failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function getAllowance(req, res) {
  if (!mongoose.isValidObjectId(req.params.eventId)) {
    return respondError(res, 400, "Invalid event ID");
  }
  try {
    const allowance = await getUserTicketAllowance({
      userId: req.user._id,
      eventId: req.params.eventId,
    });
    return res.status(200).json({
      success: true,
      activeTickets: allowance.activeTickets,
      remainingTickets: allowance.remaining,
      maximumTickets: 10,
    });
  } catch {
    console.error("Ticket allowance retrieval failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function getById(req, res) {
  const id = validateId(req, res);
  if (!id) {
    return undefined;
  }

  try {
    const booking = await getUserBooking(id, req.user._id);
    if (!booking) {
      return respondError(res, 404, "Booking not found");
    }
    return res.status(200).json({
      success: true,
      booking: toBookingResponse(booking),
    });
  } catch {
    console.error("Booking retrieval failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function cancel(req, res) {
  const id = validateId(req, res);
  if (!id) {
    return undefined;
  }

  try {
    const result = await cancelUserBooking(id, req.user._id);
    if (result.notFound) {
      return respondError(res, 404, "Booking not found");
    }
    if (result.alreadyCancelled) {
      return respondError(res, 409, "Booking has already been cancelled");
    }
    if (result.checkedInTickets) {
      return respondError(res, 409, "Bookings with checked-in tickets cannot be cancelled");
    }
    if (result.started) {
      return respondError(res, 409, "Bookings cannot be cancelled after an event has started");
    }
    if (result.eventUnavailable) {
      return respondError(res, 409, "Event details are unavailable for cancellation");
    }
    if (result.seatCapacityExceeded) {
      return respondError(res, 409, "Seat restoration would exceed event capacity");
    }
    if (result.seatRestorationFailed) {
      return respondError(res, 409, "Unable to restore event seats");
    }
    if (result.conflict) {
      return respondError(res, 409, "Booking changed during cancellation");
    }

    return res.status(200).json({
      success: true,
      booking: toBookingResponse(result.booking, result.event),
    });
  } catch {
    console.error("Booking cancellation failed");
    return respondError(res, 500, "Internal server error");
  }
}
