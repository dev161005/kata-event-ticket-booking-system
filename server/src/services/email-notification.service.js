import { env } from "../config/env.js";
import Booking from "../models/booking.model.js";
import EmailLog from "../models/email-log.model.js";
import Event from "../models/event.model.js";
import User from "../models/user.model.js";
import { enqueueEmail } from "./email-queue.service.js";
import { renderEmailTemplate } from "./email.service.js";

function paise(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format((value || 0) / 100);
}

function formatEventDate(date, timezone = "UTC") {
  if (!date) return "Unavailable";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: timezone,
    }).format(new Date(date));
  } catch {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "full",
      timeStyle: "short",
      timeZone: "UTC",
    }).format(new Date(date));
  }
}

function clientLink(path) {
  const origin = env.clientUrl.split(",")[0].trim().replace(/\/$/, "");
  return `${origin}${path}`;
}

async function bookingContext(bookingId) {
  const booking = await Booking.findById(bookingId);
  if (!booking) return null;
  const [user, event] = await Promise.all([
    User.findById(booking.user),
    Event.findById(booking.event),
  ]);
  if (!user || !event) return null;
  return { booking, user, event };
}

async function enqueueSafely(entry) {
  try {
    if (!env.emailEnabled) {
      console.warn(`[Email] Disabled - confirmation not queued for recipient ${entry.recipient}`);
      return { created: false, disabled: true };
    }
    if (!env.emailHost || !env.emailUser || !env.emailPassword) {
      console.error(`[Email] SMTP configuration incomplete - recipient ${entry.recipient}`);
      return { created: false, configurationError: true };
    }
    const result = await enqueueEmail(entry);
    console.info(
      `[Email] Queue ${result.created ? "created" : "already existed"} - recipient ${entry.recipient}, booking ${entry.idempotencyKey}`
    );
    return result;
  } catch (error) {
    console.error(`[Email] Notification could not be queued for recipient ${entry.recipient}: ${error.message}`);
    return { created: false, error: true };
  }
}

export async function notifyBookingConfirmed({ bookingId, paymentId }) {
  const context = await bookingContext(bookingId);
  if (!context) return;
  const { booking, user, event } = context;
  const key = `booking-confirmed-${bookingId}`;
  const ticketUrl = clientLink(`/bookings/${bookingId}`);
  const ticketReference = `EVT-${bookingId.toString().toUpperCase()}`;
  const details = [
    { label: "Customer", value: user.name },
    { label: "Event", value: event.name },
    { label: "Date and time", value: formatEventDate(event.eventDate, event.timezone) },
    { label: "Venue", value: event.venue },
    { label: "Booking reference", value: bookingId.toString() },
    { label: "Digital ticket reference", value: ticketReference },
    { label: "Tickets", value: String(booking.tickets) },
    { label: "Total amount", value: paise(booking.totalPrice) },
    { label: "Payment status", value: "SUCCESS" },
  ];
  const customerTemplate = renderEmailTemplate({
    heading: "Your booking is confirmed",
    intro: `Hi ${user.name}, your ticket reservation is confirmed.`,
    details,
    actionLabel: "View digital ticket",
    actionUrl: ticketUrl,
  });
  await enqueueSafely({
    idempotencyKey: key,
    recipient: user.email,
    subject: "Your EventBook Booking Is Confirmed!",
    ...customerTemplate,
  });

  const paymentTemplate = renderEmailTemplate({
    heading: "Payment successful",
    intro: `Your payment for ${event.name} was captured successfully.`,
    details: [
      ...details,
      { label: "Payment reference", value: paymentId || "Captured" },
    ],
  });
  await enqueueSafely({
    idempotencyKey: `payment-success-${bookingId}`,
    recipient: user.email,
    subject: `Payment successful - ${event.name}`,
    ...paymentTemplate,
  });

  for (const adminEmail of env.adminNotificationEmails) {
    const adminTemplate = renderEmailTemplate({
      heading: "New booking confirmed",
      intro: "A new EventBook booking was confirmed.",
      details: [
        { label: "Event", value: event.name },
        { label: "Booking reference", value: bookingId.toString() },
        { label: "Tickets", value: String(booking.tickets) },
      ],
      actionLabel: "Open booking",
      actionUrl: ticketUrl,
    });
    await enqueueSafely({
      idempotencyKey: `admin-booking-confirmed-${bookingId}-${adminEmail}`,
      recipient: adminEmail,
      subject: `New booking confirmed - ${event.name}`,
      ...adminTemplate,
    });
  }
}

export async function notifyPaymentFailure({ bookingId, status, reason }) {
  const context = await bookingContext(bookingId);
  if (!context) return;
  const { booking, user, event } = context;
  const template = renderEmailTemplate({
    heading: status === "EXPIRED" ? "Payment reservation expired" : "Payment failed",
    intro: status === "EXPIRED"
      ? "The pending reservation expired and its tickets were released."
      : "Your payment did not complete and no booking was confirmed.",
    details: [
      { label: "Event", value: event.name },
      { label: "Booking reference", value: bookingId.toString() },
      { label: "Tickets", value: String(booking.tickets) },
      { label: "Payment status", value: status },
      { label: "Reason", value: reason || "Payment was not completed" },
    ],
  });
  await enqueueSafely({
    idempotencyKey: `payment-${status.toLowerCase()}-${bookingId}`,
    recipient: user.email,
    subject: `${status === "EXPIRED" ? "Payment expired" : "Payment failed"} - ${event.name}`,
    ...template,
  });
}

export async function notifyBookingCancelled({ bookingId, paymentStatus }) {
  const context = await bookingContext(bookingId);
  if (!context) return;
  const { booking, user, event } = context;
  const refundMessage = paymentStatus === "REFUNDED"
    ? "The payment refund has been processed."
    : paymentStatus === "REFUND_PENDING"
      ? "A refund is pending provider reconciliation."
      : "No processed refund has been confirmed by the provider.";
  const template = renderEmailTemplate({
    heading: "Booking cancelled",
    intro: `Your booking for ${event.name} was cancelled successfully.`,
    details: [
      { label: "Booking reference", value: bookingId.toString() },
      { label: "Event", value: event.name },
      { label: "Date and time", value: formatEventDate(event.eventDate, event.timezone) },
      { label: "Venue", value: event.venue },
      { label: "Ticket status", value: "CANCELLED" },
      { label: "Payment/refund", value: refundMessage },
    ],
  });
  await enqueueSafely({
    idempotencyKey: `booking-cancelled-${bookingId}`,
    recipient: user.email,
    subject: `Booking cancelled - ${event.name}`,
    ...template,
  });

  for (const adminEmail of env.adminNotificationEmails) {
    const adminTemplate = renderEmailTemplate({
      heading: "Booking cancelled",
      intro: "An EventBook booking was cancelled.",
      details: [
        { label: "Event", value: event.name },
        { label: "Booking reference", value: bookingId.toString() },
        { label: "Ticket status", value: "CANCELLED" },
      ],
    });
    await enqueueSafely({
      idempotencyKey: `admin-booking-cancelled-${bookingId}-${adminEmail}`,
      recipient: adminEmail,
      subject: `Booking cancelled - ${event.name}`,
      ...adminTemplate,
    });
  }
}

export async function sendDueBookingReminders(now = new Date()) {
  const bookings = await Booking.find({ status: "confirmed" })
    .populate("user")
    .populate("event");
  let sent = 0;
  for (const booking of bookings) {
    if (!booking.user?.email || !booking.event?.eventDate) continue;
    const eventDate = new Date(booking.event.eventDate);
    if (eventDate <= now) continue;
    const schedules = [
      { hours: 24, field: "reminder24SentAt", label: "24-hour" },
      { hours: 2, field: "reminder2SentAt", label: "2-hour" },
    ];
    for (const schedule of schedules) {
      if (booking[schedule.field]) continue;
      const reminderTime = new Date(eventDate.getTime() - schedule.hours * 60 * 60 * 1000);
      if (now < reminderTime) continue;
      const idempotencyKey = `booking-reminder-${schedule.hours}h-${booking.id}`;
      if (await EmailLog.findOne({ idempotencyKey }).select("_id")) continue;
      const claimed = await Booking.findOneAndUpdate(
        { _id: booking._id, status: "confirmed", [schedule.field]: { $exists: false } },
        { $set: { [schedule.field]: now } },
        { returnDocument: "after" }
      );
      if (!claimed) continue;
      const template = renderEmailTemplate({
        heading: `${schedule.label} event reminder`,
        intro: `${booking.event.name} is coming up soon.`,
        details: [
          { label: "Customer", value: booking.user.name },
          { label: "Event", value: booking.event.name },
          { label: "Date and time", value: formatEventDate(eventDate, booking.event.timezone) },
          { label: "Venue", value: booking.event.venue },
          { label: "Booking reference", value: booking.id },
          { label: "Tickets", value: String(booking.tickets) },
        ],
        actionLabel: "View digital ticket",
        actionUrl: clientLink(`/bookings/${booking.id}`),
      });
      await enqueueSafely({
        idempotencyKey,
        recipient: booking.user.email,
        subject: `${schedule.label} reminder - ${booking.event.name}`,
        ...template,
      });
      sent += 1;
    }
  }
  return sent;
}
