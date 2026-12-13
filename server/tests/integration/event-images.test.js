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

const cloudinaryMocks = vi.hoisted(() => {
  const deleteEventImage = vi.fn();
  const replaceImage = vi.fn(async ({
    previousPublicId,
    nextPublicId,
    persist,
    canDeletePrevious,
  }) => {
    const result = await persist();
    if (
      previousPublicId
      && previousPublicId !== nextPublicId
      && await canDeletePrevious(previousPublicId)
    ) {
      await deleteEventImage(previousPublicId);
    }
    return result;
  });
  return {
    uploadEventImage: vi.fn(),
    deleteEventImage,
    getCloudinaryImageStorage: vi.fn(() => ({ replaceImage })),
  };
});

vi.mock("../../src/services/cloudinary-image-storage.service.js", () => cloudinaryMocks);

import app from "../../src/app.js";
import { connectToDatabase } from "../../src/config/database.js";
import Event from "../../src/models/event.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { hashPassword } from "../../src/utils/password.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const imageUrl = "https://images.example.test/eventbook/events/test-image.png";
const replacementImageUrl = "https://images.example.test/eventbook/events/replacement.png";
const imagePublicId = "eventbook/events/test-image";
const replacementImagePublicId = "eventbook/events/replacement";
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const futureDate = () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

let originalJwtSecret;
let passwordHash;
let eventSequence = 0;
let userSequence = 0;

async function createAuthContext(role) {
  userSequence += 1;
  const user = await User.create({
    name: `${role} image test`,
    email: `${role}-image-${userSequence}@example.test`,
    password: passwordHash,
    role,
  });
  return { user, token: generateAuthToken(user) };
}

async function insertEvent(overrides = {}) {
  eventSequence += 1;
  return Event.create({
    eventCode: `EVT-IMAGE-${eventSequence}`,
    name: "Image Test Event",
    description: "An event used for image tests.",
    venue: "Central Hall",
    category: "Music",
    eventDate: futureDate(),
    price: 250000,
    totalSeats: 100,
    availableSeats: 100,
    ...overrides,
  });
}

beforeAll(async () => {
  originalJwtSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "r2-image-integration-test-secret-0123456789";
  await connectToDatabase(createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_images_test"
  ));
  passwordHash = await hashPassword("test-password-123");
  await Promise.all([User.init(), Event.init()]);
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Event.deleteMany({})]);
  cloudinaryMocks.uploadEventImage.mockReset().mockResolvedValue({
    imageUrl,
    imagePublicId,
    imageSource: "cloudinary",
  });
  cloudinaryMocks.deleteEventImage.mockReset().mockResolvedValue(true);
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
  if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
  else process.env.JWT_SECRET = originalJwtSecret;
});

describe("admin event image upload", () => {
  it("requires admin authorization", async () => {
    const unauthenticated = await request(app)
      .post("/api/events/upload-image")
      .attach("image", png, { filename: "image.png", contentType: "image/png" });
    expect(unauthenticated.status).toBe(401);

    const user = await createAuthContext("user");
    const forbidden = await request(app)
      .post("/api/events/upload-image")
      .set("Authorization", `Bearer ${user.token}`)
      .attach("image", png, { filename: "image.png", contentType: "image/png" });
    expect(forbidden.status).toBe(403);
    expect(cloudinaryMocks.uploadEventImage).not.toHaveBeenCalled();
  });

  it("returns a Cloudinary image URL and public ID and persists the association", async () => {
    const admin = await createAuthContext("admin");
    const uploaded = await request(app)
      .post("/api/events/upload-image")
      .set("Authorization", `Bearer ${admin.token}`)
      .attach("image", png, { filename: "user-name.png", contentType: "image/png" });

    expect(uploaded.status).toBe(201);
    expect(uploaded.body).toMatchObject({
      success: true,
      imageUrl,
      imagePublicId,
      imageSource: "cloudinary",
    });
    expect(cloudinaryMocks.uploadEventImage).toHaveBeenCalledWith(
      expect.objectContaining({ buffer: png, mimetype: "image/png" })
    );

    const created = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        eventCode: "EVT-CLOUDINARY-CREATE",
        name: "Cloudinary Image Event",
        description: "Event image persisted to Cloudinary.",
        venue: "Central Hall",
        category: "Music",
        eventDate: futureDate().toISOString(),
        price: 250000,
        totalSeats: 100,
        imageUrl: uploaded.body.imageUrl,
        imagePublicId: uploaded.body.imagePublicId,
        imageAlt: uploaded.body.imageAlt,
        imageSource: uploaded.body.imageSource,
      });

    expect(created.status).toBe(201);
    expect(created.body.event.imageUrl).toBe(imageUrl);
    expect(created.body.event.imagePublicId).toBe(imagePublicId);
    expect((await Event.findById(created.body.event._id)).imagePublicId).toBe(imagePublicId);
  });

  it("deletes unassociated Cloudinary images but protects images still used by events", async () => {
    const admin = await createAuthContext("admin");
    const unusedPublicId = "eventbook/events/unused";
    const deleted = await request(app)
      .delete("/api/events/upload-image")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ imagePublicId: unusedPublicId });

    expect(deleted.status).toBe(200);
    expect(cloudinaryMocks.deleteEventImage).toHaveBeenCalledWith(unusedPublicId);

    await insertEvent({ imageUrl, imagePublicId, imageSource: "cloudinary" });
    const protectedImage = await request(app)
      .delete("/api/events/upload-image")
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ imagePublicId });

    expect(protectedImage.status).toBe(409);
    expect(cloudinaryMocks.deleteEventImage).toHaveBeenCalledOnce();
  });

  it("rejects SVG and oversized files before they reach Cloudinary", async () => {
    const admin = await createAuthContext("admin");
    const svg = await request(app)
      .post("/api/events/upload-image")
      .set("Authorization", `Bearer ${admin.token}`)
      .attach("image", Buffer.from("<svg/>"), {
        filename: "image.svg",
        contentType: "image/svg+xml",
      });
    const oversizedPng = Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]);
    const oversized = await request(app)
      .post("/api/events/upload-image")
      .set("Authorization", `Bearer ${admin.token}`)
      .attach("image", oversizedPng, {
        filename: "image.png",
        contentType: "image/png",
      });

    expect(svg.status).toBe(400);
    expect(oversized.status).toBe(400);
    expect(cloudinaryMocks.uploadEventImage).not.toHaveBeenCalled();
  });

  it("deletes the previous Cloudinary image only after the replacement is stored", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({
      imageUrl,
      imagePublicId,
      imageSource: "cloudinary",
    });
    cloudinaryMocks.deleteEventImage.mockImplementation(async (deletedPublicId) => {
      expect(deletedPublicId).toBe(imagePublicId);
      expect((await Event.findById(event._id)).imagePublicId).toBe(replacementImagePublicId);
      return true;
    });

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        imageUrl: replacementImageUrl,
        imagePublicId: replacementImagePublicId,
        imageAlt: "Replacement image",
        imageSource: "cloudinary",
      });

    expect(response.status).toBe(200);
    expect(response.body.event.imageUrl).toBe(replacementImageUrl);
    expect(response.body.event.imagePublicId).toBe(replacementImagePublicId);
    expect(cloudinaryMocks.deleteEventImage).toHaveBeenCalledOnce();
  });

  it("preserves the Cloudinary public ID when the current URL is resubmitted", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({
      imageUrl,
      imagePublicId,
      imageSource: "cloudinary",
    });

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        imageUrl,
        imagePublicId: "",
        imageSource: "manual",
      });

    expect(response.status).toBe(200);
    expect(response.body.event.imagePublicId).toBe(imagePublicId);
    expect(response.body.event.imageSource).toBe("cloudinary");
    expect(cloudinaryMocks.deleteEventImage).not.toHaveBeenCalled();
  });

  it("uses the category fallback and removes the Cloudinary image when an admin clears it", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({
      imageUrl,
      imagePublicId,
      imageSource: "cloudinary",
    });

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ imageUrl: "", imageAlt: "", imageSource: "" });

    expect(response.status).toBe(200);
    expect(response.body.event).toMatchObject({
      imageUrl: "/images/homepage/live-music.webp",
      imagePublicId: "",
      imageSource: "local-category-fallback",
    });
    expect(cloudinaryMocks.deleteEventImage).toHaveBeenCalledWith(imagePublicId);
  });

  it("preserves the current image if the event update fails and cleans only the unassociated replacement", async () => {
    const admin = await createAuthContext("admin");
    const event = await insertEvent({
      imageUrl,
      imagePublicId,
      imageSource: "cloudinary",
    });
    vi.spyOn(Event, "findOneAndUpdate").mockRejectedValueOnce(new Error("database unavailable"));

    const response = await request(app)
      .put(`/api/events/${event._id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        imageUrl: replacementImageUrl,
        imagePublicId: replacementImagePublicId,
        imageAlt: "Replacement image",
        imageSource: "cloudinary",
      });

    expect(response.status).toBe(500);
    expect((await Event.findById(event._id)).imagePublicId).toBe(imagePublicId);
    expect(cloudinaryMocks.deleteEventImage).toHaveBeenCalledWith(replacementImagePublicId);
  });

  it("continues returning existing R2 URLs without attempting to delete them", async () => {
    const admin = await createAuthContext("admin");
    const legacyEvent = await insertEvent({
      imageUrl: "https://images.example.test/legacy/event.png",
      imageSource: "cloudflare-r2",
    });

    const response = await request(app).get(`/api/events/${legacyEvent._id}`);

    expect(response.status).toBe(200);
    expect(response.body.event.imageUrl).toBe(legacyEvent.imageUrl);
    expect(response.body.event.imageSource).toBe("cloudflare-r2");
    expect(cloudinaryMocks.deleteEventImage).not.toHaveBeenCalled();
  });
});
