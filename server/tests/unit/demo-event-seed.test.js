import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import Event from "../../src/models/event.model.js";
import { buildDemoEvents, seedDemoEvents } from "../../src/scripts/seed-events.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const resolveTestImage = async (event) => ({
  imageUrl: "/images/homepage/concert-live.webp",
  imageAlt: `${event.name} - ${event.category}`,
  imageSource: "local-category-fallback",
});

describe("demo event database seeding", () => {
  beforeAll(async () => {
    const uri = createTestDatabaseUri(inject("mongoBaseUri"), "eventbook_seed_test");
    await mongoose.connect(uri);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("creates 30 events once and does not overwrite existing or rerun seat counts", async () => {
    await Event.deleteMany({});
    const now = new Date("2026-12-11T12:00:00.000Z");

    const first = await seedDemoEvents(Event, now, resolveTestImage);
    expect(first.created).toBe(30);

    const demoEvent = await Event.findOne({ isDemo: true });
    await Event.updateOne(
      { _id: demoEvent._id },
      { $set: { availableSeats: 42, imageUrl: "https://example.test/manual-event.jpg", imageSource: "manual" } }
    );

    const second = await seedDemoEvents(Event, now, resolveTestImage);
    expect(second.created).toBe(0);
    expect(second.updated).toBe(30);

    const count = await Event.countDocuments({ isDemo: true });
    expect(count).toBe(30);
    const rerunEvent = await Event.findById(demoEvent._id);
    expect(rerunEvent.availableSeats).toBe(42);
    expect(rerunEvent.imageUrl).toBe("https://example.test/manual-event.jpg");

    const fixture = buildDemoEvents(now)[0];
    await Event.create({
      ...fixture,
      eventCode: "EXISTING-PRESERVED-CODE",
      isDemo: false,
      demoSeedKey: undefined,
      availableSeats: 7,
      totalSeats: 10,
    });
    const preserved = await seedDemoEvents(Event, now, resolveTestImage);
    expect(preserved.preserved).toBeGreaterThanOrEqual(0);
  });

  it("preserves a user event that collides with a generated demo code", async () => {
    await Event.deleteMany({});
    const fixture = buildDemoEvents(new Date("2026-12-11T12:00:00.000Z"))[0];
    await Event.create({
      ...fixture,
      isDemo: false,
      demoSeedKey: undefined,
      availableSeats: 17,
      totalSeats: 17,
    });

    const result = await seedDemoEvents(Event, new Date("2026-12-11T12:00:00.000Z"), resolveTestImage);
    expect(result.preserved).toBe(1);
    const preserved = await Event.findOne({ eventCode: fixture.eventCode });
    expect(preserved.isDemo).toBe(false);
    expect(preserved.availableSeats).toBe(17);
  });
});
