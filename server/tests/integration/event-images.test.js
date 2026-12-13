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
import Event from "../../src/models/event.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { hashPassword } from "../../src/utils/password.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const imageUrl = "https://images.example.test/events/concert.png";
const legacyImageUrl = "https://legacy.example.test/events/original.jpg";
const futureDate = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

let passwordHash;
let eventSequence = 0;
let userSequence = 0;
let originalJwtSecret;

async function createAdmin() {
  userSequence += 1;
  const user = await User.create({
    name: "Image Test Admin",
    email: `image-admin-${userSequence}@example.test`,
    password: passwordHash,
    role: "admin",
  });
  return generateAuthToken(user);
}

function eventBody(overrides = {}) {
  eventSequence += 1;
  return {
    eventCode: `EVT-IMAGE-${eventSequence}`,
    name: "Image Test Event",
    description: "An event used for image tests.",
    venue: "Central Hall",
    category: "Music",
    eventDate: futureDate().toISOString(),
    price: 250000,
    totalSeats: 100,
    ...overrides,
  };
}

beforeAll(async () => {
  originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "event-image-url-test-secret-0123456789";
  await connectToDatabase(createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_images_test"
  ));
  passwordHash = await hashPassword("test-password-123");
  await Promise.all([User.init(), Event.init()]);
});

afterEach(async () => {
  await Promise.all([User.deleteMany({}), Event.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

describe("external event image URLs", () => {
  it("creates an event with an HTTPS image URL and returns it in public APIs", async () => {
    const token = await createAdmin();
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(eventBody({ imageUrl }));

    expect(response.status).toBe(201);
    expect(response.body.event.imageUrl).toBe(imageUrl);
    expect(response.body.event).not.toHaveProperty("imagePublicId");

    const eventId = response.body.event._id;
    const detail = await request(app).get(`/api/events/${eventId}`);
    const listing = await request(app).get("/api/events");
    expect(detail.status).toBe(200);
    expect(detail.body.event.imageUrl).toBe(imageUrl);
    expect(listing.body.events).toEqual(
      expect.arrayContaining([expect.objectContaining({ imageUrl })])
    );
  });

  it.each([
    ["HTTP", "http://images.example.test/event.jpg"],
    ["relative", "/uploads/events/event.jpg"],
    ["unsafe", "javascript:alert(1)"],
    ["credentials", "https://user:pass@images.example.test/event.jpg"],
  ])("rejects a non-HTTPS or unsafe image URL (%s)", async (_kind, invalidUrl) => {
    const token = await createAdmin();
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(eventBody({ imageUrl: invalidUrl }));

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/imageurl.*https/i);
  });

  it("updates an event image URL without changing the existing URL until requested", async () => {
    const token = await createAdmin();
    const event = await Event.create({
      ...eventBody({ imageUrl: legacyImageUrl, imageSource: "legacy" }),
      availableSeats: 100,
    });

    const detailsOnly = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Updated without replacing image" });
    expect(detailsOnly.status).toBe(200);
    expect(detailsOnly.body.event.imageUrl).toBe(legacyImageUrl);

    const replacement = await request(app)
      .put(`/api/events/${event.id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ imageUrl });
    expect(replacement.status).toBe(200);
    expect(replacement.body.event.imageUrl).toBe(imageUrl);
    expect((await Event.findById(event.id)).imageUrl).toBe(imageUrl);
  });

  it("uses the bundled category fallback when an image is omitted or cleared", async () => {
    const token = await createAdmin();
    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${token}`)
      .send(eventBody());

    expect(created.status).toBe(201);
    expect(created.body.event.imageUrl).toBe("/images/homepage/live-music.webp");

    const cleared = await request(app)
      .put(`/api/events/${created.body.event._id}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ imageUrl: "" });
    expect(cleared.status).toBe(200);
    expect(cleared.body.event.imageUrl).toBe("/images/homepage/live-music.webp");
  });

  it("does not expose local file-upload endpoints", async () => {
    const response = await request(app).post("/api/events/upload-image");

    expect(response.status).toBe(404);
  });
});
