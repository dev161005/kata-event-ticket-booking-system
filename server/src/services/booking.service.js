import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import Event from "../models/event.model.js";
import Payment from "../models/payment.model.js";
import Ticket from "../models/ticket.model.js";
import { notifyBookingCancelled } from "./email-notification.service.js";
import { getUserTicketAllowance, MAX_TICKET_LIMIT } from "./ticket-limit.service.js";

class BookingPriceOverflowError extends Error {}
class BookingCancellationConflictError extends Error {}

export async function createBooking({ eventId, tickets, userId }) {
  const session = await mongoose.startSession();
  let bookingDate;
  let bookingResult;

  try {
    await session.withTransaction(async () => {
      bookingDate = new Date();
      bookingResult = undefined;
      const allowance = await getUserTicketAllowance({
        userId,
        eventId,
        now: bookingDate,
        session,
      });
      if (tickets > allowance.remaining) {
        bookingResult = { ticketLimitExceeded: true };
        return;
      }

      const event = await Event.findOneAndUpdate(
        {
          _id: eventId,
          isArchived: { $ne: true },
          eventDate: { $gt: bookingDate },
          availableSeats: { $gte: tickets },
        },
        { $inc: { availableSeats: -tickets } },
        { returnDocument: "after", session }
      );

      if (!event) {
        return;
      }

      const totalPrice = event.price * tickets;
      if (!Number.isSafeInteger(totalPrice)) {
        throw new BookingPriceOverflowError();
      }

      const [booking] = await Booking.create(
        [
          {
            user: userId,
            event: event._id,
            tickets,
            totalPrice,
            priceSnapshot: event.price,
            bookingDate,
            status: "confirmed",
          },
        ],
        { session }
      );

      bookingResult = {
        booking,
        eventName: event.name,
      };
    });
  } catch (error) {
    if (error instanceof BookingPriceOverflowError) {
      return { priceOverflow: true };
    }
    throw error;
  } finally {
    await session.endSession();
  }

  if (bookingResult) {
    if (bookingResult.ticketLimitExceeded) {
      return { ticketLimitExceeded: true };
    }
    return bookingResult;
  }

  const event = await Event.findById(eventId).select(
    "isArchived eventDate availableSeats"
  );
  if (!event) {
    return { notFound: true };
  }
  if (event.isArchived) {
    return { archived: true };
  }
  if (event.eventDate <= bookingDate) {
    return { started: true };
  }
  if (event.availableSeats < tickets) {
    return { insufficientSeats: true };
  }
  return { conflict: true };
}

const eventDetailsPopulation = {
  path: "event",
  select: "name eventDate venue",
};

export async function listUserBookings(userId, { skip, limit }) {
  const filter = {
    user: userId,
    status: { $in: ["confirmed", "cancelled", "failed", "expired"] },
  };
  const [bookings, total] = await Promise.all([
    Booking.find(filter)
      .sort({ bookingDate: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(eventDetailsPopulation)
      .lean(),
    Booking.countDocuments(filter),
  ]);

  return { bookings, total };
}

export function getUserBooking(bookingId, userId) {
  return Booking.findOne({ _id: bookingId, user: userId })
    .populate(eventDetailsPopulation)
    .lean();
}

export async function cancelUserBooking(bookingId, userId) {
  const session = await mongoose.startSession();
  let cancellationDate;
  let cancellationResult;
  let stateConflict = false;

  try {
    await session.withTransaction(async () => {
      cancellationDate = new Date();
      cancellationResult = undefined;

      const booking = await Booking.findOne({
        _id: bookingId,
        user: userId,
      }).session(session);

      if (!booking) {
        cancellationResult = { notFound: true };
        return;
      }
      if (booking.status !== "confirmed") {
        cancellationResult = { alreadyCancelled: true };
        return;
      }
      if (await Ticket.exists({ booking: booking._id, status: "CHECKED_IN" }).session(session)) {
        cancellationResult = { checkedInTickets: true };
        return;
      }

      const event = await Event.findById(booking.event).session(session);
      if (!event) {
        cancellationResult = { eventUnavailable: true };
        return;
      }
      if (event.eventDate <= cancellationDate) {
        cancellationResult = { started: true };
        return;
      }

      const maxAvailableSeats = event.totalSeats - booking.tickets;
      if (maxAvailableSeats < 0 || event.availableSeats > maxAvailableSeats) {
        cancellationResult = { seatCapacityExceeded: true };
        return;
      }

      const updatedEvent = await Event.findOneAndUpdate(
        {
          _id: event._id,
          eventDate: { $gt: cancellationDate },
          availableSeats: { $lte: maxAvailableSeats },
        },
        { $inc: { availableSeats: booking.tickets } },
        { returnDocument: "after", session }
      );

      if (!updatedEvent) {
        cancellationResult = { seatRestorationFailed: true };
        return;
      }

      const cancelledBooking = await Booking.findOneAndUpdate(
        {
          _id: booking._id,
          user: userId,
          status: "confirmed",
        },
        { $set: { status: "cancelled" } },
        { returnDocument: "after", session }
      );

      if (!cancelledBooking) {
        throw new BookingCancellationConflictError();
      }
      await Ticket.updateMany(
        { booking: booking._id, status: "VALID" },
        {
          $set: { status: "CANCELLED", cancelledAt: cancellationDate },
          $unset: { qrTokenHashes: 1 },
        },
        { session }
      );

      cancellationResult = {
        booking: cancelledBooking,
        event: updatedEvent,
      };
    });
  } catch (error) {
    if (error instanceof BookingCancellationConflictError) {
      stateConflict = true;
    } else {
      throw error;
    }
  } finally {
    await session.endSession();
  }

  if (stateConflict) {
    const booking = await Booking.findOne({
      _id: bookingId,
      user: userId,
    }).select("status");
    if (!booking) {
      return { notFound: true };
    }
    return booking.status === "confirmed"
      ? { conflict: true }
      : { alreadyCancelled: true };
  }

  if (cancellationResult?.booking) {
    const payment = await Payment.findOne({ booking: cancellationResult.booking._id })
      .select("status");
    await notifyBookingCancelled({
      bookingId: cancellationResult.booking._id,
      paymentStatus: payment?.status,
    }).catch(() => {
      console.error("Booking-cancellation email notification failed");
    });
  }

  return cancellationResult;
}
