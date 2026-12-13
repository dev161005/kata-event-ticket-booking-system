import { beforeEach, describe, expect, it, vi } from "vitest";

const emailMocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: emailMocks.createTransport,
  },
}));

import {
  enqueueEmail,
  processPendingEmails,
} from "../../src/services/email-queue.service.js";
import {
  notifyBookingConfirmed,
  sendDueBookingReminders,
} from "../../src/services/email-notification.service.js";
import EmailLog from "../../src/models/email-log.model.js";
import Booking from "../../src/models/booking.model.js";
import Event from "../../src/models/event.model.js";
import User from "../../src/models/user.model.js";
import mongoose from "mongoose";
import { connectToDatabase } from "../../src/config/database.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";
import { inject } from "vitest";

let testDatabaseUri;

beforeEach(async () => {
  if (mongoose.connection.readyState === 0) {
    testDatabaseUri = createTestDatabaseUri(inject("mongoBaseUri"), "eventbook_email_test");
    await connectToDatabase(testDatabaseUri);
  }
  await EmailLog.init();
  await Promise.all([Booking.deleteMany({}), Event.deleteMany({}), User.deleteMany({})]);
  await EmailLog.deleteMany({});
  emailMocks.sendMail.mockReset();
  emailMocks.createTransport.mockReturnValue({ sendMail: emailMocks.sendMail });
  process.env.EMAIL_ENABLED = "true";
  process.env.EMAIL_HOST = "smtp.example.test";
  process.env.EMAIL_PORT = "587";
  process.env.EMAIL_USER = "test@example.test";
  process.env.EMAIL_PASSWORD = "test-password";
  process.env.EMAIL_FROM = "EventBook <test@example.test>";
});

describe("email notification queue", () => {
  it("queues booking confirmation emails for the registered user's email", async () => {
    const user = await User.create({
      name: "Booking Guest",
      email: "booking-guest@example.test",
      password: "test-password-hash",
    });
    const event = await Event.create({
      eventCode: "MAIL-CONFIRM-1",
      name: "Mail Confirmation Event",
      description: "Email test.",
      venue: "Test Hall",
      category: "Technology",
      eventDate: new Date("2027-01-01T10:00:00.000Z"),
      timezone: "Asia/Kolkata",
      price: 10000,
      totalSeats: 10,
      availableSeats: 9,
    });
    const booking = await Booking.create({
      user: user._id,
      event: event._id,
      tickets: 1,
      totalPrice: 10000,
      priceSnapshot: 10000,
      status: "confirmed",
    });

    await notifyBookingConfirmed({
      bookingId: booking._id,
      paymentId: "pay_test_confirmation",
    });

    const confirmation = await EmailLog.findOne({
      idempotencyKey: `booking-confirmed-${booking.id}`,
    });
    expect(confirmation.recipient).toBe("booking-guest@example.test");
    expect(confirmation.subject).toBe("Your EventBook Booking Is Confirmed!");
    expect(confirmation.html).toContain(`/my-tickets/${booking.id}`);
    expect(confirmation.html).toContain("View my tickets");
  });

  it("creates one email log for a repeated idempotency key", async () => {
    const first = await enqueueEmail({
      idempotencyKey: "booking-confirmed-507f1f77bcf86cd799439013",
      recipient: "guest@example.test",
      subject: "Booking confirmed",
      text: "Your booking is confirmed.",
      html: "<p>Your booking is confirmed.</p>",
    });
    const second = await enqueueEmail({
      idempotencyKey: "booking-confirmed-507f1f77bcf86cd799439013",
      recipient: "guest@example.test",
      subject: "Booking confirmed",
      text: "Your booking is confirmed.",
      html: "<p>Your booking is confirmed.</p>",
    });

    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(await EmailLog.countDocuments()).toBe(1);
  });

  it("retries temporary SMTP failures and marks eventual success as SENT", async () => {
    emailMocks.sendMail
      .mockRejectedValueOnce(new Error("temporary SMTP outage"))
      .mockResolvedValueOnce({ accepted: ["guest@example.test"] });
    await enqueueEmail({
      idempotencyKey: "payment-success-retry",
      recipient: "guest@example.test",
      subject: "Payment successful",
      text: "Payment successful.",
      html: "<p>Payment successful.</p>",
    });

    await processPendingEmails();
    let log = await EmailLog.findOne({ idempotencyKey: "payment-success-retry" });
    expect(["PENDING", "FAILED"]).toContain(log.status);

    await processPendingEmails();
    log = await EmailLog.findOne({ idempotencyKey: "payment-success-retry" });
    expect(log.status).toBe("SENT");
    expect(emailMocks.sendMail).toHaveBeenCalledTimes(2);
  });

  it("marks permanently exhausted SMTP delivery as FAILED", async () => {
    process.env.EMAIL_RETRY_LIMIT = "1";
    emailMocks.sendMail.mockRejectedValue(new Error("invalid SMTP credentials"));
    await enqueueEmail({
      idempotencyKey: "permanent-failure",
      recipient: "guest@example.test",
      subject: "Permanent failure",
      text: "Test.",
      html: "<p>Test.</p>",
    });

    await processPendingEmails();
    const log = await EmailLog.findOne({ idempotencyKey: "permanent-failure" });
    expect(log.status).toBe("FAILED");
    expect(log.attempts).toBe(1);
  });
});

describe("booking reminders", () => {
  it("sends 24-hour and 2-hour reminders once and skips cancelled bookings", async () => {
    const now = new Date();
    const user = await User.create({
      name: "Reminder Guest",
      email: "reminder@example.test",
      password: "test-password-hash",
    });
    const event24 = await Event.create({
      eventCode: "REMINDER-24",
      name: "24 Hour Event",
      description: "Reminder test.",
      venue: "Test Hall",
      category: "Technology",
      eventDate: new Date(now.getTime() + 23 * 60 * 60 * 1000),
      timezone: "Asia/Kolkata",
      price: 10000,
      totalSeats: 10,
      availableSeats: 10,
    });
    const event2 = await Event.create({
      eventCode: "REMINDER-2",
      name: "2 Hour Event",
      description: "Reminder test.",
      venue: "Test Hall",
      category: "Music",
      eventDate: new Date(now.getTime() + 90 * 60 * 1000),
      timezone: "Asia/Kolkata",
      price: 10000,
      totalSeats: 10,
      availableSeats: 10,
    });
    const booking24 = await Booking.create({
      user: user._id,
      event: event24._id,
      tickets: 1,
      totalPrice: 10000,
      priceSnapshot: 10000,
      status: "confirmed",
    });
    const booking2 = await Booking.create({
      user: user._id,
      event: event2._id,
      tickets: 1,
      totalPrice: 10000,
      priceSnapshot: 10000,
      status: "confirmed",
    });

    expect(await sendDueBookingReminders(now)).toBeGreaterThanOrEqual(1);
    const reminderCountAfterFirstRun = await EmailLog.countDocuments({
      idempotencyKey: { $regex: /^booking-reminder-/ },
    });
    await sendDueBookingReminders(now);
    expect(await EmailLog.countDocuments({
      idempotencyKey: { $regex: /^booking-reminder-/ },
    })).toBe(reminderCountAfterFirstRun);

    expect(await EmailLog.countDocuments({
      idempotencyKey: `booking-reminder-24h-${booking24.id}`,
    })).toBe(1);
    expect(await EmailLog.countDocuments({
      idempotencyKey: `booking-reminder-2h-${booking2.id}`,
    })).toBe(1);

    await Booking.updateOne({ _id: booking24._id }, { $set: { status: "cancelled" } });
    expect(await sendDueBookingReminders(now)).toBe(0);
  });
});
