import crypto from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
  vi,
} from "vitest";

const razorpayMock = vi.hoisted(() => ({
  createOrder: vi.fn(),
  fetchPayment: vi.fn(),
}));

vi.mock("razorpay", () => ({
  default: class MockRazorpay {
    constructor() {
      return {
        orders: { create: razorpayMock.createOrder },
        payments: { fetch: razorpayMock.fetchPayment },
      };
    }
  },
}));

import app from "../../src/app.js";
import { connectToDatabase } from "../../src/config/database.js";
import Booking from "../../src/models/booking.model.js";
import Event from "../../src/models/event.model.js";
import Payment from "../../src/models/payment.model.js";
import Ticket from "../../src/models/ticket.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const jwtSecret = "digital-ticket-integration-test-secret-012345";
const razorpaySecret = "digital-ticket-razorpay-secret";
const webhookSecret = "digital-ticket-webhook-secret";
let originalEnvironment;
let sequence = 0;

async function createUser(role = "user") {
  sequence += 1;
  const user = await User.create({
    name: `Ticket User ${sequence}`,
    email: `ticket-user-${sequence}@example.test`,
    password: "test-password-hash",
    role,
  });
  return { user, token: generateAuthToken(user) };
}

async function createEvent(overrides = {}) {
  sequence += 1;
  return Event.create({
    eventCode: `TICKET-${sequence}`,
    name: "Digital Ticket Event",
    description: "An event for individual ticket tests.",
    venue: "Test Arena",
    category: "Music",
    eventDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
    price: 25000,
    totalSeats: 20,
    availableSeats: 20,
    ...overrides,
  });
}

async function createPaidBooking(token, event, tickets = 1) {
  const checkout = await request(app)
    .post("/api/payments/checkout")
    .set("Authorization", `Bearer ${token}`)
    .send({
      eventId: event.id,
      tickets,
      paymentMethod: "RAZORPAY",
    });
  expect(checkout.status).toBe(201);
  const paymentId = checkout.body.payment.paymentId;
  const orderId = checkout.body.razorpay.orderId;
  const providerPaymentId = `pay_ticket_${sequence}_${tickets}`;
  const signature = crypto
    .createHmac("sha256", razorpaySecret)
    .update(`${orderId}|${providerPaymentId}`)
    .digest("hex");
  const verification = await request(app)
    .post(`/api/payments/${paymentId}/verify`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      razorpay_order_id: orderId,
      razorpay_payment_id: providerPaymentId,
      razorpay_signature: signature,
    });
  expect(verification.status).toBe(200);
  return { checkout: checkout.body, bookingId: checkout.body.booking.bookingId };
}

beforeAll(async () => {
  originalEnvironment = Object.fromEntries([
    "JWT_SECRET",
    "PAYMENT_PROVIDER",
    "PAYMENT_MODE",
    "RAZORPAY_KEY_ID",
    "RAZORPAY_KEY_SECRET",
    "RAZORPAY_WEBHOOK_SECRET",
    "EMAIL_ENABLED",
    "EMAIL_HOST",
    "EMAIL_USER",
    "EMAIL_PASSWORD",
    "CLIENT_URL",
  ].map((key) => [key, process.env[key]]));
  process.env.JWT_SECRET = jwtSecret;
  process.env.PAYMENT_PROVIDER = "razorpay";
  process.env.PAYMENT_MODE = "test";
  process.env.RAZORPAY_KEY_ID = "rzp_test_ticket";
  process.env.RAZORPAY_KEY_SECRET = razorpaySecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
  process.env.EMAIL_ENABLED = "false";
  process.env.CLIENT_URL = "https://eventbook.example.test";
  const uri = createTestDatabaseUri(inject("mongoBaseUri"), "eventbook_ticket_test");
  await connectToDatabase(uri);
  await Promise.all([
    User.init(),
    Event.init(),
    Booking.init(),
    Payment.init(),
    Ticket.init(),
  ]);
});

beforeEach(() => {
  sequence = 0;
  razorpayMock.createOrder.mockReset();
  razorpayMock.fetchPayment.mockReset();
  razorpayMock.createOrder.mockImplementation(async (order) => ({
    id: `order_${order.receipt}`,
    amount: order.amount,
    currency: "INR",
  }));
  razorpayMock.fetchPayment.mockResolvedValue({
    status: "captured",
  });
});

afterEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({})
    )
  );
  vi.restoreAllMocks();
});

afterAll(async () => {
  await mongoose.disconnect();
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("individual paid tickets", () => {
  it("generates one ticket and one unique code per ticket only after capture", async () => {
    const customer = await createUser();
    const event = await createEvent();
    const { checkout, bookingId } = await createPaidBooking(customer.token, event, 10);
    const tickets = await Ticket.find({ booking: bookingId }).select("+qrTokenHashes");

    expect(await Payment.findById(checkout.payment.paymentId).then((payment) => payment.status))
      .toBe("SUCCESS");
    expect(tickets).toHaveLength(10);
    expect(new Set(tickets.map((ticket) => ticket.ticketId)).size).toBe(10);
    expect(tickets.every((ticket) => /^[0-9a-f-]{36}$/.test(ticket.ticketId))).toBe(true);
    expect(new Set(tickets.map((ticket) => ticket.ticketCode)).size).toBe(10);
    expect(tickets.map((ticket) => ticket.ticketNumber).sort((a, b) => a - b))
      .toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(tickets.every((ticket) => ticket.status === "VALID")).toBe(true);
    expect(tickets.every((ticket) => ticket.qrTokenHashes.length === 0)).toBe(true);
  });

  it("does not create tickets while payment remains pending or fails", async () => {
    const customer = await createUser();
    const event = await createEvent();
    const checkout = await request(app)
      .post("/api/payments/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ eventId: event.id, tickets: 2, paymentMethod: "RAZORPAY" });
    expect(checkout.status).toBe(201);
    expect(await Ticket.countDocuments()).toBe(0);

    razorpayMock.fetchPayment.mockResolvedValueOnce({ status: "failed" });
    const orderId = checkout.body.razorpay.orderId;
    const providerPaymentId = "pay_ticket_failed";
    const signature = crypto
      .createHmac("sha256", razorpaySecret)
      .update(`${orderId}|${providerPaymentId}`)
      .digest("hex");
    await request(app)
      .post(`/api/payments/${checkout.body.payment.paymentId}/verify`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: providerPaymentId,
        razorpay_signature: signature,
      });

    expect(await Ticket.countDocuments()).toBe(0);
  });

  it("keeps ticket generation idempotent when payment verification is repeated", async () => {
    const customer = await createUser();
    const event = await createEvent();
    const { checkout, bookingId } = await createPaidBooking(customer.token, event, 3);
    const orderId = checkout.razorpay.orderId;
    const providerPaymentId = `pay_ticket_${sequence}_3`;
    const signature = crypto
      .createHmac("sha256", razorpaySecret)
      .update(`${orderId}|${providerPaymentId}`)
      .digest("hex");

    const repeated = await request(app)
      .post(`/api/payments/${checkout.payment.paymentId}/verify`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: providerPaymentId,
        razorpay_signature: signature,
      });

    expect(repeated.status).toBe(200);
    expect(await Ticket.countDocuments({ booking: bookingId })).toBe(3);
  });

  it("returns separate QR images and owner-only ticket PDFs", async () => {
    const customer = await createUser();
    const otherCustomer = await createUser();
    const event = await createEvent();
    const { bookingId } = await createPaidBooking(customer.token, event, 2);

    const response = await request(app)
      .get(`/api/tickets/bookings/${bookingId}`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(response.status).toBe(200);
    expect(response.body.tickets).toHaveLength(2);
    expect(response.body.tickets[0].qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(response.body.tickets[1].qrCodeDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(response.body.tickets[0].qrCodeDataUrl).not.toBe(response.body.tickets[1].qrCodeDataUrl);
    expect(response.body.tickets[0]).not.toHaveProperty("qrToken");
    expect(response.body.tickets[0]).not.toHaveProperty("qrTokenHash");
    expect(response.body.tickets[0]).not.toHaveProperty("qrTokenHashes");

    const otherOwner = await request(app)
      .get(`/api/tickets/bookings/${bookingId}`)
      .set("Authorization", `Bearer ${otherCustomer.token}`);
    expect(otherOwner.status).toBe(404);

    const ticketId = response.body.tickets[0].ticketId;
    const forbidden = await request(app)
      .get(`/api/tickets/${ticketId}/pdf`)
      .set("Authorization", `Bearer ${otherCustomer.token}`);
    expect(forbidden.status).toBe(404);

    const pdf = await request(app)
      .get(`/api/tickets/${ticketId}/pdf`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(pdf.status).toBe(200);
    expect(pdf.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.isBuffer(pdf.body)).toBe(true);
    expect(pdf.body.subarray(0, 4).toString()).toBe("%PDF");
  });

  it("allows admins to check in valid QR credentials only once", async () => {
    const customer = await createUser();
    const admin = await createUser("admin");
    const event = await createEvent();
    const { bookingId } = await createPaidBooking(customer.token, event);
    const ticket = await Ticket.findOne({ booking: bookingId });
    const token = "A".repeat(43);
    const qrTokenHash = crypto.createHash("sha256").update(token).digest("hex");
    await Ticket.updateOne({ _id: ticket._id }, { $set: { qrTokenHashes: [qrTokenHash] } });
    const customerTickets = await request(app)
      .get(`/api/tickets/bookings/${bookingId}`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(customerTickets.status).toBe(200);
    const pdf = await request(app)
      .get(`/api/tickets/${ticket.ticketId}/pdf`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(pdf.status).toBe(200);

    const forbidden = await request(app)
      .post("/api/admin/tickets/check-in")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ ticketId: ticket.ticketId, token });
    expect(forbidden.status).toBe(403);

    const invalid = await request(app)
      .post("/api/admin/tickets/check-in")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ ticketId: ticket.ticketId, token: "B".repeat(43) });
    expect(invalid.status).toBe(400);

    const first = await request(app)
      .post("/api/admin/tickets/check-in")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ ticketId: ticket.ticketId, token });
    const second = await request(app)
      .post("/api/admin/tickets/check-in")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ ticketId: ticket.ticketId, token });
    expect(first.status).toBe(200);
    expect(first.body.ticket.status).toBe("CHECKED_IN");
    expect(second.status).toBe(409);
    expect(second.body.message).toBe("Ticket already checked in.");
    expect(await Ticket.findById(ticket._id).select("+qrTokenHashes").then((item) => item.qrTokenHashes))
      .toEqual([]);
  });

  it("prevents concurrent duplicate manual check-ins", async () => {
    const customer = await createUser();
    const admin = await createUser("admin");
    const event = await createEvent();
    const { bookingId } = await createPaidBooking(customer.token, event);
    const ticket = await Ticket.findOne({ booking: bookingId });
    const makeRequest = () => request(app)
      .post("/api/admin/tickets/check-in")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ ticketCode: ticket.ticketCode });

    const responses = await Promise.all([makeRequest(), makeRequest()]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await Ticket.countDocuments({ _id: ticket._id, status: "CHECKED_IN" })).toBe(1);
  });

  it("cancels tickets with the booking and invalidates their QR credentials", async () => {
    const customer = await createUser();
    const admin = await createUser("admin");
    const event = await createEvent();
    const { bookingId } = await createPaidBooking(customer.token, event, 2);
    const before = await request(app)
      .get(`/api/tickets/bookings/${bookingId}`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(before.status).toBe(200);

    const cancelled = await request(app)
      .patch(`/api/bookings/${bookingId}/cancel`)
      .set("Authorization", `Bearer ${customer.token}`);
    expect(cancelled.status).toBe(200);
    expect(await Ticket.countDocuments({ booking: bookingId, status: "CANCELLED" })).toBe(2);
    const cancelledTickets = await Ticket.find({ booking: bookingId }).select("+qrTokenHashes");
    expect(cancelledTickets.every((ticket) => ticket.qrTokenHashes.length === 0)).toBe(true);
    const checkIn = await request(app)
      .post("/api/admin/tickets/check-in")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ ticketCode: before.body.tickets[0].ticketCode });
    expect(checkIn.status).toBe(409);
    expect(checkIn.body.message).toBe("Ticket is cancelled");
  });

  it("lists tickets for admin search and rejects unauthorized access", async () => {
    const customer = await createUser();
    const admin = await createUser("admin");
    const event = await createEvent();
    await createPaidBooking(customer.token, event, 2);
    const tickets = await Ticket.find({ event: event._id });

    const unauthorized = await request(app).get("/api/admin/tickets");
    expect(unauthorized.status).toBe(401);

    const response = await request(app)
      .get("/api/admin/tickets")
      .query({ eventId: event.id, search: tickets[0].ticketCode.slice(0, 6) })
      .set("Authorization", `Bearer ${admin.token}`);
    expect(response.status).toBe(200);
    expect(response.body.tickets).toHaveLength(1);
    expect(response.body.tickets[0].ticketCode).toBe(tickets[0].ticketCode);
  });

  it("creates tickets once when a verified payment webhook is repeated", async () => {
    const customer = await createUser();
    const event = await createEvent();
    const checkout = await request(app)
      .post("/api/payments/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ eventId: event.id, tickets: 2, paymentMethod: "RAZORPAY" });
    const payload = {
      event_id: "evt-ticket-paid-once",
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_ticket_webhook",
            order_id: checkout.body.razorpay.orderId,
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");
    const sendWebhook = () => request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(rawBody);

    expect((await sendWebhook()).status).toBe(200);
    expect((await sendWebhook()).status).toBe(200);
    expect(await Ticket.countDocuments({ booking: checkout.body.booking.bookingId })).toBe(2);
  });

  it("retries a captured webhook when transactional ticket creation fails", async () => {
    const customer = await createUser();
    const event = await createEvent();
    const checkout = await request(app)
      .post("/api/payments/checkout")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ eventId: event.id, tickets: 2, paymentMethod: "RAZORPAY" });
    const payload = {
      event_id: "evt-ticket-retry",
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: "pay_ticket_retry",
            order_id: checkout.body.razorpay.orderId,
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const signature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");
    const sendWebhook = () => request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", signature)
      .send(rawBody);
    vi.spyOn(Ticket, "create").mockRejectedValueOnce(new Error("temporary ticket insert failure"));

    expect((await sendWebhook()).status).toBe(500);
    expect(await Ticket.countDocuments()).toBe(0);
    expect((await Payment.findById(checkout.body.payment.paymentId)).webhookEventIds)
      .not.toContain(payload.event_id);

    expect((await sendWebhook()).status).toBe(200);
    expect(await Ticket.countDocuments({ booking: checkout.body.booking.bookingId })).toBe(2);
  });
});
