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
  vi,
} from "vitest";
import app from "../../src/app.js";
import { connectToDatabase } from "../../src/config/database.js";
import Booking from "../../src/models/booking.model.js";
import Event from "../../src/models/event.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const testSecret = "phase6-booking-integration-secret-0123456789";
const futureEventDate = () => new Date(Date.now() + 24 * 60 * 60 * 1000);
const bookingBody = (eventId, overrides = {}) => ({
  eventId,
  tickets: 2,
  ...overrides,
});

let testDatabaseUri;
let originalJwtSecret;
let originalJwtExpiresIn;
let userSequence = 0;
let eventSequence = 0;

async function createUser() {
  userSequence += 1;
  const user = await User.create({
    name: `Booking User ${userSequence}`,
    email: `booking-user-${userSequence}@example.com`,
    password: "test-password-hash",
  });
  return { user, token: generateAuthToken(user) };
}

async function insertEvent(overrides = {}) {
  eventSequence += 1;
  return Event.create({
    eventCode: `BOOKING-${eventSequence}`,
    name: "Booking Test Event",
    description: "An event for booking integration tests.",
    venue: "Test Hall",
    category: "Music",
    eventDate: futureEventDate(),
    price: 50000,
    totalSeats: 10,
    availableSeats: 10,
    ...overrides,
  });
}

async function insertBooking(user, event, overrides = {}) {
  return Booking.create({
    user: user._id,
    event: event._id,
    tickets: 2,
    totalPrice: 100000,
    priceSnapshot: 50000,
    bookingDate: new Date(),
    status: "confirmed",
    ...overrides,
  });
}

function postBooking(token, body) {
  const call = request(app).post("/api/bookings");
  return token
    ? call.set("Authorization", `Bearer ${token}`).send(body)
    : call.send(body);
}

beforeAll(async () => {
  originalJwtSecret = process.env.JWT_SECRET;
  originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
  process.env.JWT_SECRET = testSecret;
  process.env.JWT_EXPIRES_IN = "1h";
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_bookings_test"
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
  vi.restoreAllMocks();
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

describe("POST /api/bookings", () => {
  it("requires authentication", async () => {
    const event = await insertEvent();
    const response = await postBooking(null, bookingBody(event.id));

    expect(response.status).toBe(401);
  });

  it("rejects missing and malformed event IDs", async () => {
    const { token } = await createUser();
    const missing = await postBooking(token, { tickets: 2 });
    const malformed = await postBooking(
      token,
      bookingBody("not-an-object-id")
    );

    expect(missing.status).toBe(400);
    expect(malformed.status).toBe(400);
  });

  it.each([
    ["missing", undefined],
    ["zero", 0],
    ["negative", -1],
    ["fractional", 1.5],
    ["string", "2"],
  ])("rejects a %s ticket quantity", async (_description, tickets) => {
    const { token } = await createUser();
    const event = await insertEvent();
    const body = bookingBody(event.id);
    if (tickets === undefined) {
      delete body.tickets;
    } else {
      body.tickets = tickets;
    }

    const response = await postBooking(token, body);

    expect(response.status).toBe(400);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("returns not found for a valid but nonexistent event ID", async () => {
    const { token } = await createUser();
    const response = await postBooking(
      token,
      bookingBody(new mongoose.Types.ObjectId().toString())
    );

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Event not found");
  });

  it.each([
    ["archived", { isArchived: true }, "archived"],
    ["started", { eventDate: new Date(Date.now() - 1000) }, "started"],
  ])("rejects booking for an %s event", async (_description, overrides, message) => {
    const { token } = await createUser();
    const event = await insertEvent(overrides);
    const response = await postBooking(token, bookingBody(event.id));

    expect(response.status).toBe(409);
    expect(response.body.message.toLowerCase()).toContain(message);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("rejects insufficient seats without creating a booking", async () => {
    const { token } = await createUser();
    const event = await insertEvent({ availableSeats: 1 });
    const response = await postBooking(token, bookingBody(event.id));
    const updatedEvent = await Event.findById(event.id);

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("Insufficient");
    expect(updatedEvent.availableSeats).toBe(1);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("creates a confirmed booking using the authenticated user and current paise price", async () => {
    const { user, token } = await createUser();
    const attacker = await createUser();
    const event = await insertEvent();

    const response = await postBooking(
      token,
      bookingBody(event.id, { userId: attacker.user.id, price: 1 })
    );

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      booking: {
        eventId: event.id,
        eventName: event.name,
        tickets: 2,
        pricePerTicket: 50000,
        totalPrice: 100000,
        status: "confirmed",
      },
    });
    const booking = await Booking.findById(response.body.booking.bookingId);
    const updatedEvent = await Event.findById(event.id);
    expect(booking.user.toString()).toBe(user.id);
    expect(booking.event.toString()).toBe(event.id);
    expect(booking.priceSnapshot).toBe(50000);
    expect(booking.bookingDate).toBeInstanceOf(Date);
    expect(booking.status).toBe("confirmed");
    expect(updatedEvent.availableSeats).toBe(8);
  });

  it("rejects totals outside the safe integer range without decrementing seats", async () => {
    const { token } = await createUser();
    const event = await insertEvent({ price: Number.MAX_SAFE_INTEGER });

    const response = await postBooking(token, bookingBody(event.id));
    const updatedEvent = await Event.findById(event.id);

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("safe integer");
    expect(updatedEvent.availableSeats).toBe(10);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("rolls back the seat decrement when booking creation fails", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    vi.spyOn(Booking, "create").mockRejectedValue(
      new Error("simulated booking insert failure")
    );

    const response = await postBooking(token, bookingBody(event.id));
    const updatedEvent = await Event.findById(event.id);

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Internal server error");
    expect(JSON.stringify(response.body)).not.toContain(
      "simulated booking insert failure"
    );
    expect(updatedEvent.availableSeats).toBe(10);
    expect(await Booking.countDocuments()).toBe(0);
  });

  it("does not create duplicate bookings when MongoDB retries a transient transaction", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    const originalCreate = Booking.create.bind(Booking);
    const create = vi
      .spyOn(Booking, "create")
      .mockImplementation((...args) => originalCreate(...args));
    const admin = mongoose.connection.db.admin();
    await admin.command({
      configureFailPoint: "failCommand",
      mode: { times: 1 },
      data: {
        failCommands: ["insert"],
        errorCode: 112,
        errorLabels: ["TransientTransactionError"],
      },
    });
    let response;
    try {
      response = await postBooking(token, bookingBody(event.id));
    } finally {
      await admin.command({
        configureFailPoint: "failCommand",
        mode: "off",
      });
    }

    const updatedEvent = await Event.findById(event.id);
    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledTimes(2);
    expect(await Booking.countDocuments()).toBe(1);
    expect(updatedEvent.availableSeats).toBe(8);
  });

  it("does not overbook when requests compete for the remaining seats", async () => {
    const { token } = await createUser();
    const event = await insertEvent({ totalSeats: 5, availableSeats: 5 });
    const responses = await Promise.all([
      postBooking(token, bookingBody(event.id, { tickets: 3 })),
      postBooking(token, bookingBody(event.id, { tickets: 3 })),
    ]);
    const updatedEvent = await Event.findById(event.id);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201,
      409,
    ]);
    expect(updatedEvent.availableSeats).toBe(2);
    expect(updatedEvent.availableSeats).toBeGreaterThanOrEqual(0);
    expect(await Booking.countDocuments()).toBe(1);
  });

  it("returns a sanitized error when transaction startup fails", async () => {
    const { token } = await createUser();
    const event = await insertEvent();
    vi.spyOn(mongoose, "startSession").mockRejectedValue(
      new Error("simulated transaction infrastructure failure")
    );

    const response = await postBooking(token, bookingBody(event.id));

    expect(response.status).toBe(500);
    expect(response.body.message).toBe("Internal server error");
    expect(JSON.stringify(response.body)).not.toContain(
      "simulated transaction infrastructure failure"
    );
  });
});

describe("GET /api/bookings/my", () => {
  it("requires authentication", async () => {
    const response = await request(app).get("/api/bookings/my");

    expect(response.status).toBe(401);
  });

  it("returns only the authenticated user's bookings and includes archived event details", async () => {
    const owner = await createUser();
    const other = await createUser();
    const event = await insertEvent({ isArchived: true });
    const ownedBooking = await insertBooking(owner.user, event, {
      status: "cancelled",
    });
    await insertBooking(other.user, event);

    const response = await request(app)
      .get("/api/bookings/my")
      .set("Authorization", `Bearer ${owner.token}`)
      .query({ userId: other.user.id });

    expect(response.status).toBe(200);
    expect(response.body.bookings).toHaveLength(1);
    expect(response.body.bookings[0]).toMatchObject({
      bookingId: ownedBooking.id,
      eventId: event.id,
      eventName: event.name,
      venue: event.venue,
      tickets: 2,
      pricePerTicket: 50000,
      totalPrice: 100000,
      status: "cancelled",
    });
    expect(response.body.bookings[0].eventDate).toBe(
      event.eventDate.toISOString()
    );
  });

  it("sorts newest first and paginates only the authenticated user's bookings", async () => {
    const owner = await createUser();
    const other = await createUser();
    const event = await insertEvent();
    const older = await insertBooking(owner.user, event, {
      bookingDate: new Date("2026-01-01T00:00:00.000Z"),
    });
    const newer = await insertBooking(owner.user, event, {
      bookingDate: new Date("2026-02-01T00:00:00.000Z"),
    });
    await insertBooking(other.user, event, {
      bookingDate: new Date("2026-03-01T00:00:00.000Z"),
    });

    const firstPage = await request(app)
      .get("/api/bookings/my")
      .set("Authorization", `Bearer ${owner.token}`)
      .query({ page: 1, limit: 1 });
    const secondPage = await request(app)
      .get("/api/bookings/my")
      .set("Authorization", `Bearer ${owner.token}`)
      .query({ page: 2, limit: 1 });

    expect(firstPage.body.bookings.map((item) => item.bookingId)).toEqual([
      newer.id,
    ]);
    expect(firstPage.body.pagination).toEqual({
      page: 1,
      limit: 1,
      total: 2,
      totalPages: 2,
    });
    expect(secondPage.body.bookings.map((item) => item.bookingId)).toEqual([
      older.id,
    ]);
  });

  it("rejects invalid pagination", async () => {
    const { token } = await createUser();
    const response = await request(app)
      .get("/api/bookings/my")
      .set("Authorization", `Bearer ${token}`)
      .query({ page: 0 });

    expect(response.status).toBe(400);
  });
});

describe("GET /api/bookings/:id", () => {
  it("allows the owner to view booking and archived event details", async () => {
    const owner = await createUser();
    const event = await insertEvent({ isArchived: true });
    const booking = await insertBooking(owner.user, event);

    const response = await request(app)
      .get(`/api/bookings/${booking.id}`)
      .set("Authorization", `Bearer ${owner.token}`);

    expect(response.status).toBe(200);
    expect(response.body.booking).toMatchObject({
      bookingId: booking.id,
      eventId: event.id,
      eventName: event.name,
      eventDate: event.eventDate.toISOString(),
      venue: event.venue,
      tickets: 2,
      pricePerTicket: 50000,
      totalPrice: 100000,
      status: "confirmed",
    });
  });

  it("does not reveal another user's booking", async () => {
    const owner = await createUser();
    const other = await createUser();
    const event = await insertEvent();
    const booking = await insertBooking(owner.user, event);

    const response = await request(app)
      .get(`/api/bookings/${booking.id}`)
      .set("Authorization", `Bearer ${other.token}`);

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("Booking not found");
  });

  it("rejects invalid and nonexistent booking IDs", async () => {
    const { token } = await createUser();
    const invalid = await request(app)
      .get("/api/bookings/not-an-id")
      .set("Authorization", `Bearer ${token}`);
    const missing = await request(app)
      .get(`/api/bookings/${new mongoose.Types.ObjectId()}`)
      .set("Authorization", `Bearer ${token}`);

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
  });

  it("requires authentication", async () => {
    const response = await request(app).get(
      `/api/bookings/${new mongoose.Types.ObjectId()}`
    );

    expect(response.status).toBe(401);
  });
});

describe("PATCH /api/bookings/:id/cancel", () => {
  it("cancels the owner's confirmed booking and restores its seats once", async () => {
    const owner = await createUser();
    const event = await insertEvent({ availableSeats: 8 });
    const bookingDate = new Date("2026-01-01T00:00:00.000Z");
    const booking = await insertBooking(owner.user, event, { bookingDate });

    const response = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`)
      .send({ status: "confirmed" });
    const storedBooking = await Booking.findById(booking.id);
    const updatedEvent = await Event.findById(event.id);

    expect(response.status).toBe(200);
    expect(response.body.booking.status).toBe("cancelled");
    expect(storedBooking.status).toBe("cancelled");
    expect(storedBooking.tickets).toBe(2);
    expect(storedBooking.priceSnapshot).toBe(50000);
    expect(storedBooking.totalPrice).toBe(100000);
    expect(storedBooking.bookingDate).toEqual(bookingDate);
    expect(updatedEvent.availableSeats).toBe(10);
    expect(await Booking.countDocuments({ _id: booking.id })).toBe(1);
  });

  it("requires authentication", async () => {
    const response = await request(app).patch(
      `/api/bookings/${new mongoose.Types.ObjectId()}/cancel`
    );

    expect(response.status).toBe(401);
  });

  it("does not allow another user to cancel the booking", async () => {
    const owner = await createUser();
    const other = await createUser();
    const event = await insertEvent({ availableSeats: 8 });
    const booking = await insertBooking(owner.user, event);

    const response = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${other.token}`);

    expect(response.status).toBe(404);
    expect((await Booking.findById(booking.id)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
  });

  it("rejects invalid, nonexistent, and already cancelled bookings", async () => {
    const owner = await createUser();
    const event = await insertEvent();
    const cancelled = await insertBooking(owner.user, event, {
      status: "cancelled",
    });
    const invalid = await request(app)
      .patch("/api/bookings/not-an-id/cancel")
      .set("Authorization", `Bearer ${owner.token}`);
    const missing = await request(app)
      .patch(`/api/bookings/${new mongoose.Types.ObjectId()}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`);
    const repeated = await request(app)
      .patch(`/api/bookings/${cancelled.id}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`);

    expect(invalid.status).toBe(400);
    expect(missing.status).toBe(404);
    expect(repeated.status).toBe(409);
    expect((await Booking.findById(cancelled.id)).status).toBe("cancelled");
  });

  it("rejects cancellation after the event has started", async () => {
    const owner = await createUser();
    const event = await insertEvent({ eventDate: new Date(Date.now() - 1000) });
    const booking = await insertBooking(owner.user, event);

    const response = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`);

    expect(response.status).toBe(409);
    expect(response.body.message).toContain("started");
    expect((await Booking.findById(booking.id)).status).toBe("confirmed");
  });

  it("leaves booking status unchanged when seat restoration fails", async () => {
    const owner = await createUser();
    const event = await insertEvent({ availableSeats: 8 });
    const booking = await insertBooking(owner.user, event);
    vi.spyOn(Event, "findOneAndUpdate").mockResolvedValue(null);

    const response = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`);

    expect(response.status).toBe(409);
    expect((await Booking.findById(booking.id)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
  });

  it("rolls back seat restoration when updating the booking fails", async () => {
    const owner = await createUser();
    const event = await insertEvent({ availableSeats: 8 });
    const booking = await insertBooking(owner.user, event);
    vi.spyOn(Booking, "findOneAndUpdate").mockRejectedValue(
      new Error("simulated booking update failure")
    );

    const response = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`);

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain(
      "simulated booking update failure"
    );
    expect((await Booking.findById(booking.id)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(8);
  });

  it("restores seats only once for concurrent cancellation requests", async () => {
    const owner = await createUser();
    const event = await insertEvent({ availableSeats: 8 });
    const booking = await insertBooking(owner.user, event);
    const url = `/api/bookings/${booking.id}/cancel`;

    const responses = await Promise.all([
      request(app).patch(url).set("Authorization", `Bearer ${owner.token}`),
      request(app).patch(url).set("Authorization", `Bearer ${owner.token}`),
    ]);
    const updatedEvent = await Event.findById(event.id);
    const storedBooking = await Booking.findById(booking.id);

    expect(responses.map((response) => response.status).sort()).toEqual([
      200,
      409,
    ]);
    expect(updatedEvent.availableSeats).toBe(10);
    expect(updatedEvent.availableSeats).toBeLessThanOrEqual(
      updatedEvent.totalSeats
    );
    expect(storedBooking.status).toBe("cancelled");
  });

  it("rejects seat restoration that would exceed total seats", async () => {
    const owner = await createUser();
    const event = await insertEvent({ availableSeats: 9, totalSeats: 10 });
    const booking = await insertBooking(owner.user, event);

    const response = await request(app)
      .patch(`/api/bookings/${booking.id}/cancel`)
      .set("Authorization", `Bearer ${owner.token}`);

    expect(response.status).toBe(409);
    expect((await Booking.findById(booking.id)).status).toBe("confirmed");
    expect((await Event.findById(event.id)).availableSeats).toBe(9);
  });
});
