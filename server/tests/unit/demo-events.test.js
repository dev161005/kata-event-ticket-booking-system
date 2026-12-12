import { describe, expect, it } from "vitest";
import {
  buildDemoEvents,
  calculateEventStatus,
  getSeedDistribution,
  isSafeSeedDatabase,
} from "../../src/scripts/seed-events.js";

describe("demo event seed dataset", () => {
  it("requires explicit confirmation before allowing a remote demo database", () => {
    const previousAllow = process.env.ALLOW_DEMO_SEED;
    const previousConfirmed = process.env.DEMO_DATABASE_CONFIRMED;
    const previousEnv = process.env.NODE_ENV;
    process.env.ALLOW_DEMO_SEED = "true";
    process.env.DEMO_DATABASE_CONFIRMED = "true";
    delete process.env.NODE_ENV;

    expect(isSafeSeedDatabase("mongodb://example.mongodb.net/eventbook_demo")).toBe(true);

    process.env.DEMO_DATABASE_CONFIRMED = "false";
    expect(isSafeSeedDatabase("mongodb://example.mongodb.net/eventbook_demo")).toBe(false);

    if (previousAllow === undefined) delete process.env.ALLOW_DEMO_SEED;
    else process.env.ALLOW_DEMO_SEED = previousAllow;
    if (previousConfirmed === undefined) delete process.env.DEMO_DATABASE_CONFIRMED;
    else process.env.DEMO_DATABASE_CONFIRMED = previousConfirmed;
    if (previousEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnv;
  });
  it("generates at least 30 events with past, ongoing, and upcoming distribution", () => {
    const now = new Date("2026-12-11T12:00:00.000Z");
    const events = buildDemoEvents(now);

    expect(events.length).toBeGreaterThanOrEqual(30);
    expect(getSeedDistribution(events, now)).toEqual({
      past: 10,
      ongoing: 5,
      upcoming: 15,
    });
  });

  it("uses unique codes and integer paise prices", () => {
    const now = new Date("2026-12-11T12:00:00.000Z");
    const events = buildDemoEvents(now);
    const codes = events.map((event) => event.eventCode);

    expect(new Set(codes).size).toBe(events.length);
    for (const event of events) {
      expect(Number.isSafeInteger(event.price)).toBe(true);
      expect(event.price).toBeGreaterThanOrEqual(19900);
      expect(Number.isSafeInteger(event.availableSeats)).toBe(true);
      expect(event.availableSeats).toBe(event.totalSeats);
      expect(event.endDate.getTime()).toBeGreaterThan(event.eventDate.getTime());
      expect(event.isDemo).toBe(true);
      expect(event.demoSeedKey).toBe("eventbook-demo-v1");
    }
  });

  it("calculates past, ongoing, and upcoming status relative to a supplied time", () => {
    const now = new Date("2026-12-11T12:00:00.000Z");
    expect(calculateEventStatus({ eventDate: new Date("2026-12-11T10:00:00Z"), endDate: new Date("2026-12-11T11:00:00Z") }, now)).toBe("past");
    expect(calculateEventStatus({ eventDate: new Date("2026-12-11T11:00:00Z"), endDate: new Date("2026-12-11T13:00:00Z") }, now)).toBe("ongoing");
    expect(calculateEventStatus({ eventDate: new Date("2026-12-11T13:00:00Z"), endDate: new Date("2026-12-11T15:00:00Z") }, now)).toBe("upcoming");
  });
});
