import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import Payment from "../models/payment.model.js";

export const MAX_TICKET_LIMIT = 10;

export async function getUserTicketAllowance({ userId, eventId, now = new Date(), session }) {
  if (!mongoose.isValidObjectId(userId) || !mongoose.isValidObjectId(eventId)) {
    return { remaining: 0, activeTickets: 0 };
  }

  const pendingPayments = await Payment.find({
    user: userId,
    status: { $in: ["PENDING", "AUTHORIZED"] },
    expiresAt: { $gt: now },
  })
    .select("booking")
    .session(session || null);
  const pendingBookingIds = pendingPayments.map((payment) => payment.booking);

  const bookings = await Booking.find({
    user: userId,
    event: eventId,
    $or: [
      { status: "confirmed" },
      { status: "pending", _id: { $in: pendingBookingIds } },
    ],
  })
    .select("tickets")
    .session(session || null);

  const activeTickets = bookings.reduce(
    (total, booking) => total + (Number.isSafeInteger(booking.tickets) ? booking.tickets : 0),
    0
  );
  return {
    activeTickets,
    remaining: Math.max(0, MAX_TICKET_LIMIT - activeTickets),
  };
}
