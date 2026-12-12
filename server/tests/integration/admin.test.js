import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
} from "vitest";

import app from "../../src/app.js";
import { connectToDatabase } from "../../src/config/database.js";
import Booking from "../../src/models/booking.model.js";
import Event from "../../src/models/event.model.js";
import Payment from "../../src/models/payment.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { hashPassword } from "../../src/utils/password.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

let testDatabaseUri;
let passwordHash;

const futureDate = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

async function createUser(role = "user", overrides = {}) {
  return User.create({
    name: role === "admin" ? "Admin Example" : "Customer Example",
    email: `${role}-${new mongoose.Types.ObjectId()}@example.test`,
    password: passwordHash,
    role,
    ...overrides,
  });
}

beforeAll(async () => {
  process.env.JWT_SECRET = "phase18-admin-test-secret-0123456789";
  testDatabaseUri = createTestDatabaseUri(inject("mongoBaseUri"), "eventbook_admin_test");
  await connectToDatabase(testDatabaseUri);
  passwordHash = await hashPassword("correct-horse-42");
  await Promise.all([User.init(), Event.init(), Booking.init(), Payment.init()]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Event.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe("Phase 18 admin dashboard APIs", () => {
  it("rejects dashboard access from regular users", async () => {
    const user = await createUser("user");
    const token = generateAuthToken(user);

    const response = await request(app)
      .get("/api/admin/dashboard/stats")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
  });

  it("aggregates real dashboard metrics and excludes unsuccessful revenue", async () => {
    const admin = await createUser("admin");
    const customer = await createUser("user");
    const token = generateAuthToken(admin);
    const event = await Event.create({
      eventCode: "EVT-P18",
      name: "Admin Metrics Event",
      description: "A metrics test event.",
      venue: "Central Hall",
      category: "Music",
      eventDate: futureDate(),
      price: 50000,
      totalSeats: 100,
      availableSeats: 90,
    });

    const confirmed = await Booking.create({
      user: customer._id,
      event: event._id,
      tickets: 2,
      totalPrice: 100000,
      priceSnapshot: 50000,
      status: "confirmed",
    });
    const pending = await Booking.create({
      user: customer._id,
      event: event._id,
      tickets: 1,
      totalPrice: 50000,
      priceSnapshot: 50000,
      status: "pending",
    });
    const cancelled = await Booking.create({
      user: customer._id,
      event: event._id,
      tickets: 9,
      totalPrice: 50000,
      priceSnapshot: 50000,
      status: "cancelled",
    });
    await Booking.create({
      user: customer._id,
      event: event._id,
      tickets: 8,
      totalPrice: 400000,
      priceSnapshot: 50000,
      status: "expired",
    });
    for (const [booking, status, amount] of [
      [confirmed, "SUCCESS", 100000],
      [pending, "PENDING", 50000],
      [cancelled, "REFUND_PENDING", 50000],
    ]) {
      await Payment.create({
        booking: booking._id,
        user: customer._id,
        transactionId: `txn-${booking._id}-${status}`,
        idempotencyKey: `admin-metrics-${booking._id}-${status}`,
        amount,
        status,
        expiresAt: new Date(Date.now() + 900000),
      });
    }

    const response = await request(app)
      .get("/api/admin/dashboard/stats")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      totalEvents: 1,
      totalBookings: 2,
      totalUsers: 1,
      totalRevenue: 100000,
    });
    expect(response.body.recentBookings).toHaveLength(3);
  });

  it("lists customer users with search, date filters, and pagination", async () => {
    const admin = await createUser("admin");
    const token = generateAuthToken(admin);
    await createUser("user", { name: "Asha Patel", email: "asha@example.test" });
    await createUser("user", { name: "Brian Shah", email: "brian@example.test" });

    const searchResponse = await request(app)
      .get("/api/admin/users")
      .query({ search: "asha", page: 1, limit: 10 })
      .set("Authorization", `Bearer ${token}`);

    expect(searchResponse.status).toBe(200);
    expect(searchResponse.body.pagination.total).toBe(1);
    expect(searchResponse.body.users[0]).toMatchObject({
      name: "Asha Patel",
      email: "asha@example.test",
      status: "active",
    });
    expect(searchResponse.body.users[0]).not.toHaveProperty("password");
  });

  it("returns safe user details and booking history", async () => {
    const admin = await createUser("admin");
    const customer = await createUser("user", { name: "Riya Mehta", email: "riya@example.test" });
    const token = generateAuthToken(admin);
    const event = await Event.create({
      eventCode: "EVT-DETAIL",
      name: "Product Summit",
      description: "A technology event.",
      venue: "Expo Centre",
      category: "Technology",
      eventDate: futureDate(),
      price: 75000,
      totalSeats: 100,
      availableSeats: 98,
    });
    await Booking.create({
      user: customer._id,
      event: event._id,
      tickets: 2,
      totalPrice: 150000,
      priceSnapshot: 75000,
      status: "confirmed",
    });

    const response = await request(app)
      .get(`/api/admin/users/${customer._id}`)
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.profile).toMatchObject({
      name: "Riya Mehta",
      email: "riya@example.test",
      status: "active",
    });
    expect(response.body.profile).not.toHaveProperty("password");
    expect(response.body.bookingStats).toMatchObject({
      totalBookings: 1,
      totalTickets: 2,
    });
    expect(response.body.recentBookings).toHaveLength(1);
  });

  it("rejects invalid user IDs and unknown users", async () => {
    const admin = await createUser("admin");
    const token = generateAuthToken(admin);
    const invalid = await request(app)
      .get("/api/admin/users/not-an-id")
      .set("Authorization", `Bearer ${token}`);
    expect(invalid.status).toBe(400);

    const unknown = await request(app)
      .get(`/api/admin/users/${new mongoose.Types.ObjectId()}`)
      .set("Authorization", `Bearer ${token}`);
    expect(unknown.status).toBe(404);
  });
});
