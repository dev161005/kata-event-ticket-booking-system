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
import { createTestDatabaseUri } from "../helpers/database-uri.js";

let testDatabaseUri;
let eventSequence = 0;

const futureDate = (day) => new Date(`2027-06-${String(day).padStart(2, "0")}T12:00:00.000Z`);

async function insertEvent(overrides = {}) {
  eventSequence += 1;
  const event = {
    eventCode: `SEARCH-${eventSequence}`,
    name: "City Concert",
    description: "A live show",
    venue: "Ahmedabad Central Hall",
    category: "Music",
    eventDate: futureDate(10),
    price: 10000,
    totalSeats: 100,
    availableSeats: 100,
  };
  return Event.create({ ...event, ...overrides });
}

beforeAll(async () => {
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_search_test"
  );
  await connectToDatabase(testDatabaseUri);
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
});

describe("GET /api/events search and filtering", () => {
  it("searches event names case-insensitively and excludes archived events", async () => {
    await insertEvent({ name: "Summer Concert", isArchived: false });
    await insertEvent({ name: "Old Concert", isArchived: true });
    await insertEvent({ name: "Technology Expo" });

    const response = await request(app).get("/api/events").query({ search: "  concert  " });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].name).toBe("Summer Concert");
  });

  it("combines venue, category, date, and paise price filters", async () => {
    await insertEvent({
      name: "Music Concert",
      venue: "Ahmedabad Hall",
      category: "Music",
      eventDate: futureDate(15),
      price: 15000,
    });
    await insertEvent({
      name: "Music Workshop",
      venue: "Ahmedabad Hall",
      category: "Education",
      eventDate: futureDate(16),
      price: 18000,
    });

    const response = await request(app).get("/api/events").query({
      search: "concert",
      venue: "ahmedabad",
      category: "music",
      startDate: "2027-06-15",
      endDate: "2027-06-15",
      minPrice: "15000",
      maxPrice: "15000",
    });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].name).toBe("Music Concert");
  });

  it("sorts by price descending with a stable secondary id sort", async () => {
    await insertEvent({ name: "Low", price: 5000 });
    await insertEvent({ name: "High", price: 20000 });
    await insertEvent({ name: "Middle", price: 10000 });

    const response = await request(app).get("/api/events").query({
      sortBy: "price",
      order: "desc",
    });

    expect(response.status).toBe(200);
    expect(response.body.events.map((event) => event.price)).toEqual([20000, 10000, 5000]);
  });

  it("includes events on inclusive date boundaries", async () => {
    await insertEvent({ name: "Start", eventDate: futureDate(15) });
    await insertEvent({ name: "Outside", eventDate: futureDate(20) });

    const response = await request(app).get("/api/events").query({
      startDate: "2027-06-15",
      endDate: "2027-06-15",
    });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.events[0].name).toBe("Start");
  });

  it.each([
    [{ startDate: "not-a-date" }, "Invalid startDate"],
    [{ endDate: "2027-02-30" }, "Invalid endDate"],
    [{ startDate: "2027-07-01", endDate: "2027-06-01" }, "startDate cannot be later than endDate"],
    [{ minPrice: "-1" }, "minPrice must be a non-negative safe integer"],
    [{ maxPrice: "12.5" }, "maxPrice must be a non-negative safe integer"],
    [{ minPrice: "20000", maxPrice: "10000" }, "minPrice cannot be greater than maxPrice"],
    [{ sortBy: "availableSeats" }, "sortBy must be one of date, price, name"],
    [{ order: "sideways" }, "order must be asc or desc"],
  ])("rejects invalid search query %j", async (query, message) => {
    const response = await request(app).get("/api/events").query(query);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toContain(message);
  });

  it("paginates filtered results and reports accurate totals", async () => {
    await insertEvent({ name: "Music One", category: "Music" });
    await insertEvent({ name: "Music Two", category: "Music" });
    await insertEvent({ name: "Expo", category: "Technology" });

    const response = await request(app).get("/api/events").query({
      category: "Music",
      page: "1",
      limit: "1",
    });

    expect(response.status).toBe(200);
    expect(response.body.events).toHaveLength(1);
    expect(response.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
  });
});
