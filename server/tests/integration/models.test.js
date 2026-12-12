import mongoose from "mongoose";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  inject,
  it,
} from "vitest";
import { connectToDatabase } from "../../src/config/database.js";
import Booking from "../../src/models/booking.model.js";
import Event from "../../src/models/event.model.js";
import User from "../../src/models/user.model.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

let testDatabaseUri;

const userData = (overrides = {}) => ({
  name: "Morgan Example",
  email: "morgan@example.com",
  password: "correct-horse-42",
  ...overrides,
});

const eventData = (overrides = {}) => ({
  eventCode: "EVT-101",
  name: "Live Music Night",
  description: "An evening of live music.",
  venue: "Central Hall",
  category: "Music",
  eventDate: new Date("2027-06-15T18:00:00.000Z"),
  price: 250000,
  totalSeats: 100,
  availableSeats: 80,
  ...overrides,
});

const bookingData = (overrides = {}) => ({
  user: new mongoose.Types.ObjectId(),
  event: new mongoose.Types.ObjectId(),
  tickets: 2,
  totalPrice: 500000,
  priceSnapshot: 250000,
  ...overrides,
});

const hasIndex = (indexes, name, unique = false) =>
  indexes.some((index) => index.name === name && (!unique || index.unique));

beforeAll(async () => {
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_models_test"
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

describe("User model", () => {
  it("creates a valid user with normalized email and timestamps", async () => {
    const user = await User.create(
      userData({ name: "  Morgan Example  ", email: "  MORGAN@EXAMPLE.COM  " })
    );

    expect(user.name).toBe("Morgan Example");
    expect(user.email).toBe("morgan@example.com");
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user.updatedAt).toBeInstanceOf(Date);
  });

  it("requires name, email, and password", async () => {
    await expect(new User({}).validate()).rejects.toMatchObject({
      name: "ValidationError",
      errors: {
        name: expect.anything(),
        email: expect.anything(),
        password: expect.anything(),
      },
    });
  });

  it("rejects an invalid email", async () => {
    await expect(
      new User(userData({ email: "not-an-email" })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("rejects passwords shorter than eight characters", async () => {
    await expect(
      new User(userData({ password: "short" })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("defaults the role to user", () => {
    expect(new User(userData()).role).toBe("user");
  });

  it("rejects roles outside the allowed enum", async () => {
    await expect(
      new User(userData({ role: "owner" })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("enforces email uniqueness with a database index", async () => {
    await User.create(userData());

    await expect(User.create(userData({ name: "Another Morgan" }))).rejects.toMatchObject({
      code: 11000,
    });

    const indexes = await User.collection.indexes();
    expect(hasIndex(indexes, "email_1", true)).toBe(true);
  });
});

describe("Event model", () => {
  it("creates a valid event with an optional User reference", async () => {
    const createdBy = new mongoose.Types.ObjectId();
    const event = await Event.create(eventData({ createdBy }));

    expect(event.createdBy.toString()).toBe(createdBy.toString());
    expect(event.price).toBe(250000);
    expect(event.createdAt).toBeInstanceOf(Date);
  });

  it("requires all event details except createdBy", async () => {
    await expect(new Event({}).validate()).rejects.toMatchObject({
      name: "ValidationError",
      errors: {
        eventCode: expect.anything(),
        name: expect.anything(),
        description: expect.anything(),
        venue: expect.anything(),
        category: expect.anything(),
        eventDate: expect.anything(),
        price: expect.anything(),
        totalSeats: expect.anything(),
        availableSeats: expect.anything(),
      },
    });
  });

  it("rejects negative prices", async () => {
    await expect(
      new Event(eventData({ price: -1 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("rejects fractional paise values", async () => {
    await expect(
      new Event(eventData({ price: 2500.5 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it.each([
    ["fractional total seats", { totalSeats: 1.5 }],
    ["zero total seats", { totalSeats: 0 }],
    ["negative available seats", { availableSeats: -1 }],
    ["fractional available seats", { availableSeats: 2.5 }],
  ])("rejects %s", async (_description, overrides) => {
    await expect(
      new Event(eventData(overrides)).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("rejects available seats greater than total seats", async () => {
    await expect(
      new Event(eventData({ totalSeats: 10, availableSeats: 11 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("enforces eventCode uniqueness with a database index", async () => {
    await Event.create(eventData());

    await expect(
      Event.create(eventData({ name: "Another event" }))
    ).rejects.toMatchObject({ code: 11000 });

    const indexes = await Event.collection.indexes();
    expect(hasIndex(indexes, "eventCode_1", true)).toBe(true);
    expect(hasIndex(indexes, "eventDate_1")).toBe(true);
    expect(hasIndex(indexes, "category_1")).toBe(true);
    expect(hasIndex(indexes, "venue_1")).toBe(true);
    expect(hasIndex(indexes, "price_1")).toBe(true);
  });
});

describe("Booking model", () => {
  it("creates a valid booking with its timestamps", async () => {
    const booking = await Booking.create(bookingData());

    expect(booking.user).toBeInstanceOf(mongoose.Types.ObjectId);
    expect(booking.event).toBeInstanceOf(mongoose.Types.ObjectId);
    expect(booking.createdAt).toBeInstanceOf(Date);
    expect(booking.updatedAt).toBeInstanceOf(Date);
  });

  it("requires user, event, tickets, totalPrice, and priceSnapshot", async () => {
    await expect(new Booking({}).validate()).rejects.toMatchObject({
      name: "ValidationError",
      errors: {
        user: expect.anything(),
        event: expect.anything(),
        tickets: expect.anything(),
        totalPrice: expect.anything(),
        priceSnapshot: expect.anything(),
      },
    });
  });

  it.each([0, -1])("rejects ticket quantity %s", async (tickets) => {
    await expect(
      new Booking(bookingData({ tickets })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("rejects an invalid status", async () => {
    await expect(
      new Booking(bookingData({ status: "unknown" })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("accepts the pending status used by demo payment reservations", async () => {
    await expect(
      new Booking(bookingData({ status: "pending" })).validate()
    ).resolves.toBeUndefined();
  });

  it("rejects negative prices", async () => {
    await expect(
      new Booking(bookingData({ totalPrice: -1 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
    await expect(
      new Booking(bookingData({ priceSnapshot: -1 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("rejects fractional paise values", async () => {
    await expect(
      new Booking(bookingData({ totalPrice: 2500.5 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
    await expect(
      new Booking(bookingData({ priceSnapshot: 2500.5 })).validate()
    ).rejects.toMatchObject({ name: "ValidationError" });
  });

  it("defaults status to confirmed and bookingDate to now", () => {
    const booking = new Booking(bookingData());

    expect(booking.status).toBe("confirmed");
    expect(booking.bookingDate).toBeInstanceOf(Date);
  });

  it("creates indexes for user, event, status, and bookingDate", async () => {
    const indexes = await Booking.collection.indexes();

    expect(hasIndex(indexes, "user_1")).toBe(true);
    expect(hasIndex(indexes, "event_1")).toBe(true);
    expect(hasIndex(indexes, "status_1")).toBe(true);
    expect(hasIndex(indexes, "bookingDate_1")).toBe(true);
  });
});
