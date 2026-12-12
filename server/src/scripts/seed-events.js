import "dotenv/config";
import mongoose from "mongoose";
import Event from "../models/event.model.js";
import { findEventImage } from "../services/event-image.service.js";

export const DEMO_SEED_KEY = "eventbook-demo-v1";

function addDays(date, days, hours = 0) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000 + hours * 60 * 60 * 1000);
}

export function calculateEventStatus(event, now = new Date()) {
  const start = new Date(event.eventDate).getTime();
  const end = event.endDate ? new Date(event.endDate).getTime() : null;
  if (end !== null && end <= now.getTime()) return "past";
  if (start <= now.getTime()) {
    return end === null || end > now.getTime() ? "ongoing" : "past";
  }
  return "upcoming";
}

export function getSeedDistribution(events, now = new Date()) {
  const distribution = { past: 0, ongoing: 0, upcoming: 0 };
  for (const event of events) {
    distribution[calculateEventStatus(event, now)] += 1;
  }
  return distribution;
}

export function buildDemoEvents(now = new Date()) {
  const pastNames = [
    ["Music Festival 2026", "Music", "Nehru Indoor Stadium, Chennai", 149900, 12000],
    ["International Technology Summit", "Technology", "Jio World Convention Centre, Mumbai", 249900, 5000],
    ["Cricket Championship", "Sports", "Narendra Modi Stadium, Ahmedabad", 299900, 50000],
    ["Business Leadership Conference", "Business", "Mahatma Mandir, Gandhinagar", 129900, 3000],
    ["Theatre Festival", "Theatre", "Prithvi Theatre, Mumbai", 49900, 800],
    ["Startup Innovation Expo", "Arts", "Phoenix Marketcity, Pune", 79900, 2500],
    ["Photography Exhibition", "Arts", "India Habitat Centre, Delhi", 39900, 1200],
    ["Football Tournament", "Sports", "Jawaharlal Nehru Stadium, Delhi", 199900, 30000],
    ["Comedy Night", "Entertainment", "The Laugh Store, Bengaluru", 59900, 900],
    ["Cultural Dance Festival", "Festival", "Ravindra Natya Mandir, Mumbai", 69900, 2000],
  ];
  const ongoingNames = [
    ["Live Music Festival", "Music", "EKA Arena, Ahmedabad", 149900, 15000],
    ["International Gaming Convention", "Technology", "BIEC, Bengaluru", 99900, 8000],
    ["Technology Exhibition", "Technology", "Hitex Exhibition Centre, Hyderabad", 79900, 10000],
    ["Sports Championship", "Sports", "Sardar Vallabhbhai Patel Stadium, Ahmedabad", 249900, 25000],
    ["Cultural Festival", "Festival", "Phoenix Marketcity, Pune", 49900, 5000],
  ];
  const upcomingNames = [
    ["New Year Music Festival", "Music", "NESCO Exhibition Centre, Mumbai", 299900, 20000],
    ["International AI Conference", "Conference", "Jio World Convention Centre, Mumbai", 399900, 3500],
    ["Cricket Premier League", "Sports", "Chinnaswamy Stadium, Bengaluru", 249900, 40000],
    ["Football Championship", "Sports", "Jawaharlal Nehru Stadium, Delhi", 299900, 50000],
    ["Business Networking Summit", "Business", "Mahatma Mandir, Gandhinagar", 149900, 2500],
    ["Startup Pitch Competition", "Technology", "IIM Ahmedabad Campus, Ahmedabad", 49900, 1200],
    ["Comedy Night Live", "Entertainment", "The Comedy Store, Mumbai", 69900, 1000],
    ["Theatre Musical", "Theatre", "NCPA, Mumbai", 129900, 1800],
    ["Photography Exhibition", "Arts", "India Habitat Centre, Delhi", 29900, 1000],
    ["Food and Cultural Festival", "Food", "Phoenix Marketcity, Pune", 39900, 5000],
    ["Developer Conference", "Technology", "HICC, Hyderabad", 199900, 4000],
    ["EDM Night", "Music", "EKA Arena, Ahmedabad", 149900, 12000],
    ["Fashion Show", "Arts", "DLF Emporio, Delhi", 99900, 1500],
    ["Technology Expo", "Technology", "Bharat Mandapam, Delhi", 79900, 12000],
    ["International Sports Tournament", "Sports", "Narendra Modi Stadium, Ahmedabad", 499900, 50000],
  ];

  const makeEvent = (item, index, status) => {
    const [name, category, venue, price, seats] = item;
    let start;
    let end;
    if (status === "past") {
      start = addDays(now, -(180 - index * 12), 18);
      end = addDays(start, 1);
    } else if (status === "ongoing") {
      start = addDays(now, 0, -3);
      end = addDays(now, 0, 5);
    } else {
      start = addDays(now, 7 + index * 12, 17);
      end = addDays(start, index % 3 === 0 ? 1 : 0, index % 3 === 0 ? 0 : 4);
    }
    const codeSuffix = `${now.getUTCFullYear()}-${String(index + 1).padStart(2, "0")}`;
    return {
      eventCode: `DEMO-${status.toUpperCase()}-${codeSuffix}`,
      name,
      description: `A fictional ${status} demo event presented for EventBook assessment. This listing is not an official event announcement.`,
      venue,
      category,
      eventDate: start,
      endDate: end,
      price,
      totalSeats: seats,
      availableSeats: seats,
      isArchived: false,
      isDemo: true,
      demoSeedKey: DEMO_SEED_KEY,
    };
  };

  return [
    ...pastNames.map((item, index) => makeEvent(item, index, "past")),
    ...ongoingNames.map((item, index) => makeEvent(item, index, "ongoing")),
    ...upcomingNames.map((item, index) => makeEvent(item, index, "upcoming")),
  ];
}

export async function seedDemoEvents(EventModel, now = new Date(), imageResolver = findEventImage) {
  const events = buildDemoEvents(now);
  let created = 0;
  let updated = 0;
  let preserved = 0;
  let matchedImages = 0;
  let fallbackImages = 0;
  const imageCache = new Map();

  for (const event of events) {
    const existing = await EventModel.findOne({ eventCode: event.eventCode });
    if (existing && existing.isDemo !== true) {
      preserved += 1;
      continue;
    }
    if (existing) {
      const update = {
        name: event.name,
        description: event.description,
        venue: event.venue,
        category: event.category,
        eventDate: event.eventDate,
        endDate: event.endDate,
        price: event.price,
        isDemo: true,
        demoSeedKey: DEMO_SEED_KEY,
      };
      if (!existing.imageUrl) {
        const cacheKey = `${event.name}|${event.category}`;
        if (!imageCache.has(cacheKey)) imageCache.set(cacheKey, await imageResolver(event));
        const image = imageCache.get(cacheKey);
        update.imageUrl = image.imageUrl;
        update.imageAlt = image.imageAlt;
        update.imageSource = image.imageSource;
      }
      await EventModel.updateOne(
        { _id: existing._id, isDemo: true },
        { $set: update }
      );
      if (!existing.imageUrl) {
        if (imageCache.get(`${event.name}|${event.category}`).imageSource === "local-category-fallback") fallbackImages++;
        else matchedImages++;
      }
      updated += 1;
      continue;
    }

    const cacheKey = `${event.name}|${event.category}`;
    if (!imageCache.has(cacheKey)) imageCache.set(cacheKey, await imageResolver(event));
    const image = imageCache.get(cacheKey);
    await EventModel.create({
      ...event,
      imageUrl: image.imageUrl,
      imageAlt: image.imageAlt,
      imageSource: image.imageSource,
    });
    if (image.imageSource === "local-category-fallback") fallbackImages++;
    else matchedImages++;
    created += 1;
  }
  return { created, updated, preserved, matchedImages, fallbackImages, total: events.length };
}

export function isSafeSeedDatabase(uri) {
  if (process.env.NODE_ENV === "production") return false;
  if (process.env.ALLOW_DEMO_SEED !== "true") return false;
  try {
    const parsed = new URL(uri);
    const host = parsed.hostname;
    const databaseName = decodeURIComponent(parsed.pathname.replace(/^\/+/, "").split("/")[0] || "");
    const localHost = host === "127.0.0.1" || host === "localhost" || host === "::1";
    const isolatedName = /(?:test|dev|demo)/i.test(databaseName);
    const explicitlyConfirmedRemoteDatabase =
      process.env.DEMO_DATABASE_CONFIRMED === "true" &&
      host.includes("mongodb.net");
    if (explicitlyConfirmedRemoteDatabase) return true;
    return localHost &&
      (isolatedName || process.env.DEMO_DATABASE_CONFIRMED === "true");
  } catch {
    return false;
  }
}

async function main() {
  const uri = process.env.SEED_MONGODB_URI || process.env.MONGODB_URI;
  if (!uri || !isSafeSeedDatabase(uri)) {
    console.error("Demo seed blocked: use a local test/dev/demo MongoDB database and set ALLOW_DEMO_SEED=true.");
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(uri);
  try {
    const result = await seedDemoEvents(Event);
    console.info(`Demo events seed complete: ${result.created} created, ${result.updated} refreshed, ${result.preserved} existing preserved.`);
  } catch (error) {
    console.error(`Demo event seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && process.argv[1].endsWith("seed-events.js")) {
  await main();
}
