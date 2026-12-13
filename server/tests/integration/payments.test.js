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
  refundPayment: vi.fn(),
}));

vi.mock("razorpay", () => ({
  default: class MockRazorpay {
    constructor() {
      return {
        orders: { create: razorpayMock.createOrder },
        payments: {
          fetch: razorpayMock.fetchPayment,
          refund: razorpayMock.refundPayment,
        },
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
import EmailLog from "../../src/models/email-log.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const testSecret = "phase13-razorpay-integration-secret-0123456789";
const keyId = "rzp_test_mock_key";
const keySecret = "razorpay-test-key-secret";
const webhookSecret = "razorpay-test-webhook-secret";
let testDatabaseUri;
let originalEnvironment;
let userSequence = 0;
let eventSequence = 0;

async function createUser() {
  userSequence += 1;
  const user = await User.create({
    name: `Razorpay User ${userSequence}`,
    email: `razorpay-user-${userSequence}@example.com`,
    password: "test-password-hash",
  });
  return { user, token: generateAuthToken(user) };
}

async function insertEvent(overrides = {}) {
  eventSequence += 1;
  return Event.create({
    eventCode: `RAZORPAY-${eventSequence}`,
    name: "Razorpay Test Event",
    description: "A mocked Razorpay test event.",
    venue: "Mock Hall",
    category: "Technology",
    eventDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
    price: 125000,
    totalSeats: 10,
    availableSeats: 10,
    ...overrides,
  });
}

async function checkout(token, eventId, tickets = 2, overrides = {}) {
  return request(app)
    .post("/api/payments/checkout")
    .set("Authorization", `Bearer ${token}`)
    .send({
      eventId,
      tickets,
      paymentMethod: "RAZORPAY",
      ...overrides,
    });
}

function signature(orderId, paymentId) {
  return crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

beforeAll(async () => {
  originalEnvironment = {
    JWT_SECRET: process.env.JWT_SECRET,
    PAYMENT_PROVIDER: process.env.PAYMENT_PROVIDER,
    PAYMENT_MODE: process.env.PAYMENT_MODE,
    RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
    RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET,
    PAYMENT_RESERVATION_EXPIRY_MS:
      process.env.PAYMENT_RESERVATION_EXPIRY_MS,
    EMAIL_ENABLED: process.env.EMAIL_ENABLED,
    EMAIL_HOST: process.env.EMAIL_HOST,
    EMAIL_PORT: process.env.EMAIL_PORT,
    EMAIL_USER: process.env.EMAIL_USER,
    EMAIL_PASSWORD: process.env.EMAIL_PASSWORD,
    EMAIL_FROM: process.env.EMAIL_FROM,
    ADMIN_NOTIFICATION_EMAILS: process.env.ADMIN_NOTIFICATION_EMAILS,
  };
  process.env.JWT_SECRET = testSecret;
  process.env.PAYMENT_PROVIDER = "razorpay";
  process.env.PAYMENT_MODE = "test";
  process.env.RAZORPAY_KEY_ID = keyId;
  process.env.RAZORPAY_KEY_SECRET = keySecret;
  process.env.RAZORPAY_WEBHOOK_SECRET = webhookSecret;
  process.env.PAYMENT_RESERVATION_EXPIRY_MS = "600000";
  process.env.EMAIL_ENABLED = "true";
  process.env.EMAIL_HOST = "smtp.example.test";
  process.env.EMAIL_PORT = "587";
  process.env.EMAIL_USER = "devchaniyara05@gmail.com";
  process.env.EMAIL_PASSWORD = "test-app-password";
  process.env.EMAIL_FROM = "EventBook <devchaniyara05@gmail.com>";
  process.env.ADMIN_NOTIFICATION_EMAILS = "";
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_razorpay_test"
  );
  await connectToDatabase(testDatabaseUri);
  await Promise.all([
    User.init(),
    Event.init(),
    Booking.init(),
    Payment.init(),
    Ticket.init(),
    EmailLog.init(),
  ]);
});

beforeEach(() => {
  razorpayMock.createOrder.mockReset();
  razorpayMock.fetchPayment.mockReset();
  razorpayMock.refundPayment.mockReset();
  razorpayMock.createOrder.mockImplementation(async (order) => ({
    id: `order_mock_${order.receipt}`,
    amount: order.amount,
    currency: "INR",
  }));
  razorpayMock.fetchPayment.mockResolvedValue({
    id: "pay_mock",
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
  for (const [name, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("Razorpay checkout", () => {
  it("rejects a single checkout request for more than 10 tickets", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const response = await checkout(token, event.id, 11);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("You can book a maximum of 10 tickets per event.");
  });
  it("rejects a checkout that exceeds the 10-ticket limit for one user and event", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const first = await checkout(token, event.id, 7);
    expect(first.status).toBe(201);
    const second = await checkout(token, event.id, 4);
    expect(second.status).toBe(400);
    expect(second.body.message).toBe("You can book a maximum of 10 tickets per event.");
  });
  it("requires authentication", async () => {
    const event = await insertEvent();
    const response = await request(app)
      .post("/api/payments/checkout")
      .send({ eventId: event.id, tickets: 2 });
    expect(response.status).toBe(401);
  });

  it("reports payment service unavailable when Razorpay credentials are missing", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const originalKeyId = process.env.RAZORPAY_KEY_ID;
    const originalKeySecret = process.env.RAZORPAY_KEY_SECRET;
    delete process.env.RAZORPAY_KEY_ID;
    delete process.env.RAZORPAY_KEY_SECRET;
    let response;
    try {
      response = await checkout(token, event.id, 2);
    } finally {
      if (originalKeyId === undefined) delete process.env.RAZORPAY_KEY_ID;
      else process.env.RAZORPAY_KEY_ID = originalKeyId;
      if (originalKeySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
      else process.env.RAZORPAY_KEY_SECRET = originalKeySecret;
    }

    expect(response.status).toBe(503);
    expect(response.body.message).toBe("Razorpay test mode is not configured");
    expect(await Payment.countDocuments()).toBe(0);
    expect(await Event.findById(event.id).then((item) => item.availableSeats)).toBe(10);
  });

  it("rejects totals below the Razorpay 100-paise minimum", async () => {
    const { token } = await createUser();
    const event = await insertEvent({ price: 25 });
    const response = await checkout(token, event.id, 2);
    expect(response.status).toBe(400);
    expect(response.body.message).toContain("100 paise");
    expect(razorpayMock.createOrder).not.toHaveBeenCalled();
  });

  it("creates an INR paise Razorpay order from server-calculated amounts", async () => {
    const { user, token } = await createUser();
    const event = await insertEvent();
    const response = await checkout(token, event.id, 2);

    expect(response.status).toBe(201);
    expect(razorpayMock.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 250000,
        currency: "INR",
        receipt: expect.stringMatching(/^eventbook_/),
      })
    );
    expect(response.body).toMatchObject({
      provider: "razorpay",
      mode: "test",
      razorpay: {
        keyId,
        amount: 250000,
        currency: "INR",
      },
      payment: { amount: 250000, status: "PENDING" },
      booking: { status: "pending" },
    });
    const payment = await Payment.findById(response.body.payment.paymentId);
    const booking = await Booking.findById(response.body.booking.bookingId);
    expect(payment.user.toString()).toBe(user.id);
    expect(payment.providerOrderId).toBe(response.body.razorpay.orderId);
    expect(booking.totalPrice).toBe(250000);
    expect(await Event.findById(event.id).then((item) => item.availableSeats)).toBe(8);
  });

  it("restores seats and marks records failed when Razorpay order creation fails", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    razorpayMock.createOrder.mockRejectedValueOnce(
      new Error("provider unavailable")
    );

    const response = await checkout(token, event.id, 2);
    const payment = await Payment.findOne();
    const booking = await Booking.findOne();

    expect(response.status).toBe(502);
    expect(payment.status).toBe("FAILED");
    expect(booking.status).toBe("failed");
    expect(await Event.findById(event.id).then((item) => item.availableSeats)).toBe(10);
  });

  it("does not oversell concurrent checkouts", async () => {
    const { token } = await createUser();
    const event = await insertEvent({ totalSeats: 5, availableSeats: 5 });
    const responses = await Promise.all([
      checkout(token, event.id, 3),
      checkout(token, event.id, 3),
    ]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await Event.findById(event.id).then((item) => item.availableSeats)).toBe(2);
  });

  it("returns the existing checkout for a repeated idempotency key", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const first = await checkout(token, event.id, 2, {
      idempotencyKey: "checkout-repeat",
    });
    const second = await checkout(token, event.id, 2, {
      idempotencyKey: "checkout-repeat",
    });
    expect([first.status, second.status].sort()).toEqual([200, 201]);
    expect(await Booking.countDocuments()).toBe(1);
    expect(await Payment.countDocuments()).toBe(1);
  });
});

describe("Razorpay verification", () => {
  it("supports verification by order ID without a payment route parameter", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 2);
    const orderId = checkoutResponse.body.razorpay.orderId;
    const providerPaymentId = "pay_captured_by_order";
    const response = await request(app)
      .post("/api/payments/verify")
      .set("Authorization", `Bearer ${token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: providerPaymentId,
        razorpay_signature: signature(orderId, providerPaymentId),
      });
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.booking.status).toBe("confirmed");
  });
  it("accepts a valid captured payment signature and confirms once", async () => {
    const { user, token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 2);
    const paymentId = checkoutResponse.body.payment.paymentId;
    const orderId = checkoutResponse.body.razorpay.orderId;
    const paymentIdFromRazorpay = "pay_captured_1";
    const body = {
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentIdFromRazorpay,
      razorpay_signature: signature(orderId, paymentIdFromRazorpay),
    };

    const first = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send(body);
    const second = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send(body);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(await Payment.findById(paymentId).then((item) => item.status)).toBe("SUCCESS");
    expect(await Booking.findById(checkoutResponse.body.booking.bookingId).then((item) => item.status)).toBe("confirmed");
    expect(await Ticket.countDocuments({ booking: checkoutResponse.body.booking.bookingId })).toBe(2);
    const confirmationEmails = await EmailLog.find({
      idempotencyKey: `booking-confirmed-${checkoutResponse.body.booking.bookingId}`,
    });
    expect(confirmationEmails).toHaveLength(1);
    expect(confirmationEmails[0].recipient).toBe(user.email);
    expect(confirmationEmails[0].subject).toBe("Your EventBook Booking Is Confirmed!");
  });

  it("creates exactly one independent ticket for every ticket in a ten-ticket payment", async () => {
    const { token } = await createUser();
    const event = await insertEvent({ totalSeats: 10, availableSeats: 10 });
    const checkoutResponse = await checkout(token, event.id, 10);
    const paymentId = checkoutResponse.body.payment.paymentId;
    const orderId = checkoutResponse.body.razorpay.orderId;
    const providerPaymentId = "pay_captured_ten";

    const response = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: providerPaymentId,
        razorpay_signature: signature(orderId, providerPaymentId),
      });

    const tickets = await Ticket.find({ booking: checkoutResponse.body.booking.bookingId })
      .select("+qrTokenHashes")
      .sort({ ticketNumber: 1 });
    expect(response.status).toBe(200);
    expect(tickets).toHaveLength(10);
    expect(tickets.map((ticket) => ticket.ticketNumber)).toEqual(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
    );
    expect(new Set(tickets.map((ticket) => ticket.id)).size).toBe(10);
    expect(new Set(tickets.map((ticket) => ticket.ticketCode)).size).toBe(10);
    expect(tickets.every((ticket) => ticket.status === "VALID")).toBe(true);
    expect(tickets.every((ticket) => ticket.qrTokenHashes.length === 0)).toBe(true);
  });

  it("rejects an invalid signature", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 2);
    const paymentId = checkoutResponse.body.payment.paymentId;
    const orderId = checkoutResponse.body.razorpay.orderId;
    const response = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: "pay_invalid",
        razorpay_signature: "invalid",
      });
    expect(response.status).toBe(400);
  });

  it("rejects a wrong Razorpay Order ID", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 2);
    const paymentId = checkoutResponse.body.payment.paymentId;
    const response = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        razorpay_order_id: "order_wrong",
        razorpay_payment_id: "pay_wrong",
        razorpay_signature: signature("order_wrong", "pay_wrong"),
      });
    expect(response.status).toBe(400);
  });

  it("does not allow a non-owner to verify a payment", async () => {
    const owner = await createUser();
    const other = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(owner.token, event.id, 2);
    const paymentId = checkoutResponse.body.payment.paymentId;
    const response = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${other.token}`)
      .send({
        razorpay_order_id: checkoutResponse.body.razorpay.orderId,
        razorpay_payment_id: "pay_other",
        razorpay_signature: "anything",
      });
    expect(response.status).toBe(404);
  });

  it("does not confirm an authorized-only payment", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 2);
    const paymentId = checkoutResponse.body.payment.paymentId;
    const orderId = checkoutResponse.body.razorpay.orderId;
    razorpayMock.fetchPayment.mockResolvedValue({
      id: "pay_authorized",
      status: "authorized",
    });
    const paymentIdFromRazorpay = "pay_authorized";
    const response = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentIdFromRazorpay,
        razorpay_signature: signature(orderId, paymentIdFromRazorpay),
      });
    expect(response.status).toBe(200);
    expect(response.body.payment.status).toBe("AUTHORIZED");
    expect(response.body.booking.status).toBe("pending");
  });

  it("does not confirm a late captured payment after expiry and initiates reconciliation/refund", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 2);
    const paymentId = checkoutResponse.body.payment.paymentId;
    await Payment.findByIdAndUpdate(paymentId, {
      expiresAt: new Date(Date.now() - 1000),
      status: "EXPIRED",
    });
    await Booking.findByIdAndUpdate(
      checkoutResponse.body.booking.bookingId,
      { status: "expired" }
    );
    razorpayMock.refundPayment.mockResolvedValue({
      id: "rfnd_mock",
      status: "processed",
    });
    const orderId = checkoutResponse.body.razorpay.orderId;
    const providerPaymentId = "pay_late";
    const response = await request(app)
      .post(`/api/payments/${paymentId}/verify`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        razorpay_order_id: orderId,
        razorpay_payment_id: providerPaymentId,
        razorpay_signature: signature(orderId, providerPaymentId),
      });
    expect(response.status).toBe(409);
    expect(response.body.message).toContain("reconciliation");
    expect(razorpayMock.refundPayment).toHaveBeenCalledWith(
      providerPaymentId,
      { amount: 250000 }
    );
  });
});

describe("Razorpay webhooks", () => {
  it("rejects an invalid webhook signature", async () => {
    const response = await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", "invalid")
      .send(JSON.stringify({ event: "payment.captured" }));
    expect(response.status).toBe(400);
  });

  it("returns a controlled error when webhook verification is not configured", async () => {
    const originalWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    delete process.env.RAZORPAY_WEBHOOK_SECRET;
    let response;
    try {
      response = await request(app)
        .post("/api/payments/webhook")
        .set("Content-Type", "application/json")
        .send(JSON.stringify({ event: "payment.captured" }));
    } finally {
      if (originalWebhookSecret === undefined) {
        delete process.env.RAZORPAY_WEBHOOK_SECRET;
      } else {
        process.env.RAZORPAY_WEBHOOK_SECRET = originalWebhookSecret;
      }
    }

    expect(response.status).toBe(503);
    expect(response.body.message).toBe(
      "Razorpay webhook verification is not configured"
    );
  });

  it("processes payment.failed once and restores seats once", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const checkoutResponse = await checkout(token, event.id, 3);
    const payment = await Payment.findById(checkoutResponse.body.payment.paymentId);
    await Payment.findByIdAndUpdate(payment.id, {
      providerPaymentId: "pay_failed",
    });
    const payload = {
      event_id: "evt_failed_1",
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: "pay_failed",
            order_id: payment.providerOrderId,
          },
        },
      },
    };
    const rawBody = JSON.stringify(payload);
    const webhookSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");
    const first = await request(app)
      .post("/api/payments/webhook")
      .set("Content-Type", "application/json")
      .set("x-razorpay-signature", webhookSignature)
      .send(rawBody);
    expect(first.status).toBe(200);
    expect(await Payment.findById(payment.id).then((item) => item.status)).toBe("FAILED");
    expect(await Booking.findById(checkoutResponse.body.booking.bookingId).then((item) => item.status)).toBe("failed");
    expect(await Event.findById(event.id).then((item) => item.availableSeats)).toBe(10);
  });
});
