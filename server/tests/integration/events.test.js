import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  inject,
  it,
} from "vitest";
import app from "../../src/app.js";
import { connectToDatabase } from "../../src/config/database.js";
import Booking from "../../src/models/booking.model.js";
import Event from "../../src/models/event.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { hashPassword } from "../../src/utils/password.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const testSecret = "phase4-integration-test-secret-0123456789";
const futureDate = (days = 10) =>
  new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
const futureUtcDay = (days) => {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};
const atUtcDay = (day, time) => new Date(`${day}T${time}Z`);
const eventBody = (overrides = {}) => {
  eventSequence += 1;
  return {
    eventCode: `EVT-${eventSequence}`,
    name: "City Lights Live",
    description: "An evening of live music.",
    venue: "Central Hall",
    category: "Music",
    eventDate: futureDate(eventSequence),
    price: 250000,
    totalSeats: 100,
    ...overrides,
  };
};
const requestAs = (httpRequest, token) =>
  httpRequest.set("Authorization", `Bearer ${token}`);

let testDatabaseUri;
let passwordHash;
let eventSequence = 0;
let userSequence = 0;
let originalJwtSecret;
let originalJwtExpiresIn;

async function createAuthContext(role = "user") {
  userSequence += 1;
  const user = await User.create({
    name: `${role} Test User`,
    email: `${role}-${userSequence}@example.com`,
    password: passwordHash,
    role,
  });

  return { user, token: generateAuthToken(user) };
}

async function insertEvent(overrides = {}) {
  const data = eventBody();
  return Event.create({
    ...data,
    availableSeats: data.totalSeats,
    ...overrides,
  });
}

beforeAll(async () => {
  originalJwtSecret = process.env.JWT_SECRET;
  originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
  process.env.JWT_SECRET = testSecret;
  process.env.JWT_EXPIRES_IN = "1h";
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_events_test"
  );
  await connectToDatabase(testDatabaseUri);
  passwordHash = await hashPassword("test-password-123");
  await Promise.all([User.init(), Event.init(), Booking.init()]);
});

afterEach(async () => {
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({})
    )
  );
});

afterAll(async () => {
  await mongoose.disconnect();
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
  if (originalJwtExpiresIn === undefined) {
    delete process.env.JWT_EXPIRES_IN;
  } else {
    process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
  }
});

describe("POST /api/events", () => {
  it("allows an admin to create an event with server-controlled fields", async () => {
    const admin = await createAuthContext("admin");
    const spoofedCreator = new mongoose.Types.ObjectId();
    const response = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(
      eventBody({
        createdBy: spoofedCreator,
        availableSeats: 1,
        isArchived: true,
        archivedAt: futureDate(),
      })
    );

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.event.createdBy).toBe(admin.user.id);
    expect(response.body.event.createdBy).not.toBe(spoofedCreator.toString());
    expect(response.body.event.availableSeats).toBe(100);
    expect(response.body.event.isArchived).toBe(false);
    expect(response.body.event.archivedAt).toBeFalsy();
  });

  it("requires authentication and admin authorization", async () => {
    const response = await request(app)
      .post("/api/events")
      .send(eventBody());
    expect(response.status).toBe(401);

    const user = await createAuthContext("user");
    const forbidden = await requestAs(
      request(app).post("/api/events"),
      user.token
    ).send(eventBody());
    expect(forbidden.status).toBe(403);
  });

  it.each([
    ["name"],
    ["description"],
    ["venue"],
    ["category"],
    ["eventDate"],
    ["price"],
    ["totalSeats"],
  ])("rejects a missing %s", async (field) => {
    const admin = await createAuthContext("admin");
    const body = eventBody();
    delete body[field];

    const response = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(body);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it.each([
    ["invalid date", "not-a-date"],
    ["past date", new Date(Date.now() - 60_000).toISOString()],
  ])("rejects an %s", async (_description, eventDate) => {
    const admin = await createAuthContext("admin");
    const response = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(eventBody({ eventDate }));

    expect(response.status).toBe(400);
  });

  it.each([
    ["negative price", { price: -1 }],
    ["fractional price", { price: 2500.5 }],
    ["zero seats", { totalSeats: 0 }],
    ["negative seats", { totalSeats: -1 }],
    ["fractional seats", { totalSeats: 1.5 }],
  ])("rejects %s", async (_description, overrides) => {
    const admin = await createAuthContext("admin");
    const response = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(eventBody(overrides));

    expect(response.status).toBe(400);
  });

  it("returns 409 when eventCode is already used", async () => {
    const admin = await createAuthContext("admin");
    const body = eventBody();
    const first = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(body);
    const duplicate = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(body);

    expect(first.status).toBe(201);
    expect(duplicate.status).toBe(409);
  });

  it("generates a unique eventCode when the admin does not supply one", async () => {
    const admin = await createAuthContext("admin");
    const firstBody = eventBody();
    const secondBody = eventBody();
    delete firstBody.eventCode;
    delete secondBody.eventCode;

    const first = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(firstBody);
    const second = await requestAs(
      request(app).post("/api/events"),
      admin.token
    ).send(secondBody);

    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.event.eventCode).toMatch(/^EVT-[A-Z0-9-]+$/);
    expect(second.body.event.eventCode).toMatch(/^EVT-[A-Z0-9-]+$/);
    expect(first.body.event.eventCode).not.toBe(second.body.event.eventCode);
  });
});

describe("GET /api/events", () => {
  it("returns an empty public listing when no events exist", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      events: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
  });

  it("lists public events with pagination without requiring authentication", async () => {
    const first = await insertEvent();
    const second = await insertEvent();

    const pageOne = await request(app).get("/api/events?page=1&limit=1");
    const pageTwo = await request(app).get("/api/events?page=2&limit=1");

    expect(pageOne.status).toBe(200);
    expect(pageOne.body.events).toHaveLength(1);
    expect(pageOne.body.events[0]._id).toBe(first.id);
    expect(pageTwo.body.events).toHaveLength(1);
    expect(pageTwo.body.events[0]._id).toBe(second.id);
    expect(pageOne.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it("excludes archived events", async () => {
    const visible = await insertEvent();
    await insertEvent({
      isArchived: true,
      archivedAt: new Date(),
    });

    const response = await request(app).get("/api/events");

    expect(response.body.events.map((event) => event._id)).toEqual([visible.id]);
  });

  it("rejects invalid pagination values", async () => {
    const zeroPage = await request(app).get("/api/events?page=0");
    const oversizedLimit = await request(app).get("/api/events?limit=101");

    expect(zeroPage.status).toBe(400);
    expect(oversizedLimit.status).toBe(400);
  });

  it.each([
    ["full name", "Acoustic Concert Night"],
    ["partial name", "concert"],
    ["case-insensitive name", "CONCERT"],
    ["trimmed name", "  concert  "],
  ])("searches event names by %s", async (_description, search) => {
    const match = await insertEvent({ name: "Acoustic Concert Night" });
    await insertEvent({ name: "Technology Expo" });

    const response = await request(app).get("/api/events").query({ search });

    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event._id)).toEqual([match.id]);
  });

  it("treats search text as a literal and returns no matches cleanly", async () => {
    const match = await insertEvent({ name: "Live (Acoustic)+ Concert" });
    await insertEvent({ name: "Acoustic Concert" });

    const literalMatch = await request(app)
      .get("/api/events")
      .query({ search: "(Acoustic)+" });
    const noMatch = await request(app)
      .get("/api/events")
      .query({ search: "unlisted event" });

    expect(literalMatch.body.events.map((event) => event._id)).toEqual([match.id]);
    expect(noMatch.body.events).toEqual([]);
    expect(noMatch.body.pagination.total).toBe(0);
  });

  it("rejects excessively long search text", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ search: "a".repeat(101) });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("never returns archived events from a search", async () => {
    const visible = await insertEvent({ name: "Concert in the Park" });
    await insertEvent({
      name: "Concert in the Hall",
      isArchived: true,
      archivedAt: new Date(),
    });

    const response = await request(app)
      .get("/api/events")
      .query({ search: "concert" });

    expect(response.body.events.map((event) => event._id)).toEqual([visible.id]);
  });

  it.each([
    ["exact", "Ahmedabad Riverfront"],
    ["partial", "Riverfront"],
    ["case-insensitive", "ahmedabad"],
    ["trimmed", "  riverfront  "],
  ])("filters by %s venue text", async (_description, venue) => {
    const match = await insertEvent({ venue: "Ahmedabad Riverfront" });
    await insertEvent({ venue: "Surat City Hall" });

    const response = await request(app).get("/api/events").query({ venue });

    expect(response.body.events.map((event) => event._id)).toEqual([match.id]);
  });

  it("returns an empty result for a venue with no matches", async () => {
    await insertEvent({ venue: "Ahmedabad Riverfront" });

    const response = await request(app)
      .get("/api/events")
      .query({ venue: "Vadodara" });

    expect(response.body.events).toEqual([]);
  });

  it.each([
    ["matching", "Music", 1],
    ["case-insensitive", "music", 1],
    ["unknown", "Comedy", 0],
  ])("filters by %s category", async (_description, category, expectedCount) => {
    const match = await insertEvent({ category: "Music" });
    await insertEvent({ category: "Theatre" });

    const response = await request(app).get("/api/events").query({ category });

    expect(response.body.events).toHaveLength(expectedCount);
    if (expectedCount) {
      expect(response.body.events[0]._id).toBe(match.id);
    }
  });

  it("filters by startDate only and includes the start boundary", async () => {
    const startDay = futureUtcDay(3);
    const before = await insertEvent({
      eventDate: atUtcDay(futureUtcDay(2), "23:59:59.999"),
    });
    const boundary = await insertEvent({
      eventDate: atUtcDay(startDay, "00:00:00.000"),
    });
    const after = await insertEvent({
      eventDate: atUtcDay(futureUtcDay(4), "12:00:00.000"),
    });

    const response = await request(app)
      .get("/api/events")
      .query({ startDate: startDay });

    expect(response.body.events.map((event) => event._id)).toEqual([
      boundary.id,
      after.id,
    ]);
    expect(response.body.events.map((event) => event._id)).not.toContain(before.id);
  });

  it("filters by endDate only and includes the entire end day", async () => {
    const endDay = futureUtcDay(4);
    const before = await insertEvent({
      eventDate: atUtcDay(futureUtcDay(3), "12:00:00.000"),
    });
    const boundary = await insertEvent({
      eventDate: atUtcDay(endDay, "23:59:59.999"),
    });
    const after = await insertEvent({
      eventDate: atUtcDay(futureUtcDay(5), "00:00:00.000"),
    });

    const response = await request(app)
      .get("/api/events")
      .query({ endDate: endDay });

    expect(response.body.events.map((event) => event._id)).toEqual([
      before.id,
      boundary.id,
    ]);
    expect(response.body.events.map((event) => event._id)).not.toContain(after.id);
  });

  it("applies both date boundaries inclusively", async () => {
    const startDay = futureUtcDay(3);
    const endDay = futureUtcDay(4);
    const before = await insertEvent({
      eventDate: atUtcDay(futureUtcDay(2), "23:59:59.999"),
    });
    const start = await insertEvent({
      eventDate: atUtcDay(startDay, "00:00:00.000"),
    });
    const end = await insertEvent({
      eventDate: atUtcDay(endDay, "23:59:59.999"),
    });
    const after = await insertEvent({
      eventDate: atUtcDay(futureUtcDay(5), "00:00:00.000"),
    });

    const response = await request(app)
      .get("/api/events")
      .query({ startDate: startDay, endDate: endDay });

    expect(response.body.events.map((event) => event._id)).toEqual([
      start.id,
      end.id,
    ]);
    expect(response.body.events.map((event) => event._id)).not.toContain(before.id);
    expect(response.body.events.map((event) => event._id)).not.toContain(after.id);
  });

  it("accepts ISO date-time range values", async () => {
    const day = futureUtcDay(4);
    const event = await insertEvent({
      eventDate: atUtcDay(day, "12:00:00.000"),
    });
    await insertEvent({
      eventDate: atUtcDay(day, "18:00:00.000"),
    });

    const response = await request(app)
      .get("/api/events")
      .query({
        startDate: `${day}T11:00:00.000Z`,
        endDate: `${day}T13:00:00.000Z`,
      });

    expect(response.body.events.map((item) => item._id)).toEqual([event.id]);
  });

  it.each([
    "2026-12-11T10:00:00Z",
    "2026-12-11T10:00:00+05:30",
    "2026-12-11T10:00:00+14:00",
    "2026-12-11T10:00:00-14:00",
  ])("accepts ISO date-time with valid timezone offset %s", async (startDate) => {
    const response = await request(app)
      .get("/api/events")
      .query({ startDate });

    expect(response.status).toBe(200);
  });

  it.each([
    "2026-12-11T10:00:00+14:01",
    "2026-12-11T10:00:00+14:59",
    "2026-12-11T10:00:00-14:01",
    "2026-12-11T10:00:00-14:59",
  ])("rejects ISO date-time with invalid timezone offset %s", async (startDate) => {
    const response = await request(app)
      .get("/api/events")
      .query({ startDate });

    expect(response.status).toBe(400);
  });

  it.each([
    ["invalid calendar date", "2026-02-30"],
    ["invalid date text", "next-week"],
  ])("rejects an %s filter", async (_description, startDate) => {
    const response = await request(app)
      .get("/api/events")
      .query({ startDate });

    expect(response.status).toBe(400);
  });

  it("rejects a startDate later than endDate", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ startDate: futureUtcDay(5), endDate: futureUtcDay(4) });

    expect(response.status).toBe(400);
  });

  it("filters by minimum price in integer paise and includes the boundary", async () => {
    const boundary = await insertEvent({ price: 5000 });
    const higher = await insertEvent({ price: 15000 });
    await insertEvent({ price: 4999 });

    const response = await request(app)
      .get("/api/events")
      .query({ minPrice: 5000 });

    expect(response.body.events.map((event) => event._id)).toEqual([
      boundary.id,
      higher.id,
    ]);
  });

  it("filters by maximum price and includes the boundary", async () => {
    const lower = await insertEvent({ price: 5000 });
    const boundary = await insertEvent({ price: 20000 });
    await insertEvent({ price: 20001 });

    const response = await request(app)
      .get("/api/events")
      .query({ maxPrice: 20000 });

    expect(response.body.events.map((event) => event._id)).toEqual([
      lower.id,
      boundary.id,
    ]);
  });

  it("combines minimum and maximum price boundaries in paise", async () => {
    const lowerBoundary = await insertEvent({ price: 5000 });
    const upperBoundary = await insertEvent({ price: 20000 });
    await insertEvent({ price: 4999 });
    await insertEvent({ price: 20001 });

    const response = await request(app)
      .get("/api/events")
      .query({ minPrice: 5000, maxPrice: 20000 });

    expect(response.body.events.map((event) => event._id)).toEqual([
      lowerBoundary.id,
      upperBoundary.id,
    ]);
  });

  it.each([
    ["negative", "-1"],
    ["decimal", "1.5"],
    ["unsafe", "9007199254740992"],
  ])("rejects a %s price filter", async (_description, minPrice) => {
    const response = await request(app)
      .get("/api/events")
      .query({ minPrice });

    expect(response.status).toBe(400);
  });

  it("rejects a minimum price greater than the maximum", async () => {
    const response = await request(app)
      .get("/api/events")
      .query({ minPrice: 20000, maxPrice: 5000 });

    expect(response.status).toBe(400);
  });

  it("combines all filters using AND logic", async () => {
    const startDay = futureUtcDay(3);
    const endDay = futureUtcDay(5);
    const match = await insertEvent({
      name: "Acoustic Concert Night",
      venue: "Ahmedabad Riverfront",
      category: "Music",
      eventDate: atUtcDay(futureUtcDay(4), "12:00:00.000"),
      price: 8000,
    });
    await insertEvent({
      name: "Acoustic Concert Night",
      venue: "Surat Riverfront",
      category: "Music",
      eventDate: atUtcDay(futureUtcDay(4), "12:00:00.000"),
      price: 8000,
    });
    await insertEvent({
      name: "Technology Expo",
      venue: "Ahmedabad Riverfront",
      category: "Technology",
      eventDate: atUtcDay(futureUtcDay(4), "12:00:00.000"),
      price: 8000,
    });

    const response = await request(app).get("/api/events").query({
      search: "CONCERT",
      venue: "ahmedabad",
      category: "music",
      startDate: startDay,
      endDate: endDay,
      minPrice: 5000,
      maxPrice: 20000,
    });

    expect(response.body.events.map((event) => event._id)).toEqual([match.id]);
    expect(response.body.pagination.total).toBe(1);
  });

  it.each([
    ["date", "asc", ["Early", "Middle", "Late"]],
    ["date", "desc", ["Late", "Middle", "Early"]],
    ["price", "asc", ["Early", "Middle", "Late"]],
    ["price", "desc", ["Late", "Middle", "Early"]],
    ["name", "asc", ["Alpha", "Bravo", "Charlie"]],
    ["name", "desc", ["Charlie", "Bravo", "Alpha"]],
  ])("sorts by %s in %s order", async (sortBy, order, expectedNames) => {
    const day = futureUtcDay(4);
    await insertEvent({
      name: "Middle",
      price: 20000,
      eventDate: atUtcDay(day, "12:00:00.000"),
    });
    await insertEvent({
      name: "Early",
      price: 5000,
      eventDate: atUtcDay(day, "10:00:00.000"),
    });
    await insertEvent({
      name: "Late",
      price: 40000,
      eventDate: atUtcDay(day, "14:00:00.000"),
    });
    if (sortBy === "name") {
      await Event.updateOne({ name: "Middle" }, { name: "Bravo" });
      await Event.updateOne({ name: "Early" }, { name: "Alpha" });
      await Event.updateOne({ name: "Late" }, { name: "Charlie" });
    }

    const response = await request(app)
      .get("/api/events")
      .query({ sortBy, order });

    expect(response.body.events.map((event) => event.name)).toEqual(expectedNames);
  });

  it("defaults to event date ascending and uses a stable ID tie-breaker", async () => {
    const day = futureUtcDay(4);
    const first = await insertEvent({
      name: "Same Date One",
      eventDate: atUtcDay(day, "12:00:00.000"),
    });
    const second = await insertEvent({
      name: "Same Date Two",
      eventDate: atUtcDay(day, "12:00:00.000"),
    });
    const earlier = await insertEvent({
      name: "Earlier Date",
      eventDate: atUtcDay(futureUtcDay(3), "12:00:00.000"),
    });

    const response = await request(app).get("/api/events");

    expect(response.body.events.map((event) => event._id)).toEqual([
      earlier.id,
      first.id,
      second.id,
    ]);
  });

  it.each([
    ["sortBy", "rating"],
    ["order", "sideways"],
  ])("rejects unsupported %s values", async (key, value) => {
    const response = await request(app)
      .get("/api/events")
      .query({ [key]: value });

    expect(response.status).toBe(400);
  });

  it("calculates pagination totals after filtering", async () => {
    await insertEvent({ category: "Music" });
    await insertEvent({ category: "Music" });
    await insertEvent({ category: "Theatre" });

    const response = await request(app)
      .get("/api/events")
      .query({ category: "music", page: 2, limit: 1 });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.pagination).toEqual({
      page: 2,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });
});

describe("GET /api/events/:id", () => {
  it("returns a public event by ID", async () => {
    const event = await insertEvent();
    const response = await request(app).get(`/api/events/${event.id}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      event: { _id: event.id, eventCode: event.eventCode },
    });
  });

  it("rejects malformed IDs and returns 404 for missing events", async () => {
    const invalid = await request(app).get("/api/events/not-an-id");
    const missing = await request(app).get(
      `/api/events/${new mongoose.Types.ObjectId()}`
    );

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it("does not expose archived events", async () => {
    const event = await insertEvent({ isArchived: true, archivedAt: new Date() });
    const response = await request(app).get(`/api/events/${event.id}`);

    expect(response.status).toBe(404);
  });
});

describe("PUT /api/events/:id", () => {
  it("allows an admin to update permitted event details", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const response = await requestAs(
      request(app).put(`/api/events/${event.id}`),
      admin.token
    ).send({
      name: "Updated Live Music",
      venue: "New Central Hall",
      price: 300000,
      eventDate: futureDate(20),
    });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      _id: event.id,
      name: "Updated Live Music",
      venue: "New Central Hall",
      price: 300000,
    });
    expect(response.body.event.totalSeats).toBe(event.totalSeats);
    expect(response.body.event.availableSeats).toBe(event.availableSeats);
  });

  it("requires an admin", async () => {
    const event = await insertEvent();
    const unauthenticated = await request(app)
      .put(`/api/events/${event.id}`)
      .send({ name: "Changed" });
    const user = await createAuthContext("user");
    const forbidden = await requestAs(
      request(app).put(`/api/events/${event.id}`),
      user.token
    ).send({ name: "Changed" });

    expect(unauthenticated.status).toBe(401);
    expect(forbidden.status).toBe(403);
  });

  it("validates the ID and returns 404 for a missing event", async () => {
    const admin = await createAuthContext("admin");
    const invalid = await requestAs(
      request(app).put("/api/events/bad-id"),
      admin.token
    ).send({ name: "Changed" });
    const missing = await requestAs(
      request(app).put(`/api/events/${new mongoose.Types.ObjectId()}`),
      admin.token
    ).send({ name: "Changed" });

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it.each([
    ["past event date", { eventDate: new Date(Date.now() - 60_000).toISOString() }],
    ["invalid event date", { eventDate: "invalid" }],
    ["negative price", { price: -1 }],
    ["fractional price", { price: 1.5 }],
  ])("rejects an update with %s", async (_description, update) => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const response = await requestAs(
      request(app).put(`/api/events/${event.id}`),
      admin.token
    ).send(update);

    expect(response.status).toBe(400);
  });

  it.each([
    ["eventCode", "CHANGED-CODE"],
    ["totalSeats", 500],
    ["availableSeats", 500],
    ["createdBy", new mongoose.Types.ObjectId()],
    ["isArchived", true],
    ["archivedAt", new Date().toISOString()],
  ])("rejects attempts to update protected field %s", async (field, value) => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const response = await requestAs(
      request(app).put(`/api/events/${event.id}`),
      admin.token
    ).send({ [field]: value });

    expect(response.status).toBe(400);
    const unchanged = await Event.findById(event.id);
    expect(unchanged.eventCode).toBe(event.eventCode);
    expect(unchanged.totalSeats).toBe(event.totalSeats);
    expect(unchanged.createdBy).toBeFalsy();
    expect(unchanged.isArchived).toBe(false);
  });

  it("rejects an empty update", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const response = await requestAs(
      request(app).put(`/api/events/${event.id}`),
      admin.token
    ).send({});

    expect(response.status).toBe(400);
  });
});

describe("DELETE /api/events/:id", () => {
  it("archives an event instead of permanently deleting it", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const response = await requestAs(
      request(app).delete(`/api/events/${event.id}`),
      admin.token
    );

    expect(response.status).toBe(200);
    expect(response.body.event.isArchived).toBe(true);
    expect(response.body.event.archivedAt).toBeTruthy();
    expect(await Event.exists({ _id: event.id })).toBeTruthy();
  });

  it("preserves booking history while archiving an event", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const user = await createAuthContext("user");
    await Booking.create({
      user: user.user.id,
      event: event.id,
      tickets: 1,
      totalPrice: event.price,
      priceSnapshot: event.price,
    });

    const response = await requestAs(
      request(app).delete(`/api/events/${event.id}`),
      admin.token
    );

    expect(response.status).toBe(200);
    expect(await Event.exists({ _id: event.id })).toBeTruthy();
    expect(await Booking.countDocuments({ event: event.id })).toBe(1);
  });

  it("requires authentication and admin authorization", async () => {
    const event = await insertEvent();
    const unauthenticated = await request(app).delete(`/api/events/${event.id}`);
    const user = await createAuthContext("user");
    const forbidden = await requestAs(
      request(app).delete(`/api/events/${event.id}`),
      user.token
    );

    expect(unauthenticated.status).toBe(401);
    expect(forbidden.status).toBe(403);
  });

  it("returns 400 for an invalid ID and 404 for a missing event", async () => {
    const admin = await createAuthContext("admin");
    const invalid = await requestAs(
      request(app).delete("/api/events/invalid"),
      admin.token
    );
    const missing = await requestAs(
      request(app).delete(`/api/events/${new mongoose.Types.ObjectId()}`),
      admin.token
    );

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it("handles repeated archival safely and hides the event from public reads", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const first = await requestAs(
      request(app).delete(`/api/events/${event.id}`),
      admin.token
    );
    const archivedAt = first.body.event.archivedAt;
    const repeated = await requestAs(
      request(app).delete(`/api/events/${event.id}`),
      admin.token
    );
    const listed = await request(app).get("/api/events");
    const detail = await request(app).get(`/api/events/${event.id}`);

    expect(first.status).toBe(200);
    expect(repeated.status).toBe(200);
    expect(repeated.body.event.archivedAt).toBe(archivedAt);
    expect(listed.body.events).toHaveLength(0);
    expect(detail.status).toBe(404);
  });
});

describe("POST /api/events/:id/add-seats", () => {
  it("atomically increases totalSeats and availableSeats", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({ totalSeats: 10, availableSeats: 6 });
    const response = await requestAs(
      request(app).post(`/api/events/${event.id}/add-seats`),
      admin.token
    ).send({ quantity: 5 });

    expect(response.status).toBe(200);
    expect(response.body.event.totalSeats).toBe(15);
    expect(response.body.event.availableSeats).toBe(11);
  });

  it("does not lose concurrent seat additions", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({ totalSeats: 10, availableSeats: 6 });
    const addSeats = () =>
      requestAs(
        request(app).post(`/api/events/${event.id}/add-seats`),
        admin.token
      ).send({ quantity: 1 });
    const responses = await Promise.all([addSeats(), addSeats()]);
    const updated = await Event.findById(event.id);

    expect(responses.map((response) => response.status)).toEqual([200, 200]);
    expect(updated.totalSeats).toBe(12);
    expect(updated.availableSeats).toBe(8);
  });

  it.each([
    ["zero", 0],
    ["negative", -1],
    ["decimal", 1.5],
    ["string", "2"],
  ])("rejects a %s seat quantity", async (_description, quantity) => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent();
    const response = await requestAs(
      request(app).post(`/api/events/${event.id}/add-seats`),
      admin.token
    ).send({ quantity });

    expect(response.status).toBe(400);
  });

  it("requires authentication and admin authorization", async () => {
    const event = await insertEvent();
    const unauthenticated = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .send({ quantity: 1 });
    const user = await createAuthContext("user");
    const forbidden = await requestAs(
      request(app).post(`/api/events/${event.id}/add-seats`),
      user.token
    ).send({ quantity: 1 });

    expect(unauthenticated.status).toBe(401);
    expect(forbidden.status).toBe(403);
  });

  it("returns 400 for an invalid ID and 404 for a missing event", async () => {
    const admin = await createAuthContext("admin");
    const invalid = await requestAs(
      request(app).post("/api/events/invalid/add-seats"),
      admin.token
    ).send({ quantity: 1 });
    const missing = await requestAs(
      request(app).post(
        `/api/events/${new mongoose.Types.ObjectId()}/add-seats`
      ),
      admin.token
    ).send({ quantity: 1 });

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it("rejects seat additions to archived events", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({ isArchived: true, archivedAt: new Date() });
    const response = await requestAs(
      request(app).post(`/api/events/${event.id}/add-seats`),
      admin.token
    ).send({ quantity: 1 });

    expect(response.status).toBe(409);
  });
});
