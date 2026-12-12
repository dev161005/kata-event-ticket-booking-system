import "dotenv/config";
import crypto from "node:crypto";
import mongoose from "mongoose";
import Event from "../models/event.model.js";
import { isSafeSeedDatabase } from "./seed-events.js";

export function generateUniqueEventCode(usedCodes) {
  let code;
  do {
    code = `EVT-${crypto.randomBytes(6).toString("hex").toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
  } while (usedCodes.has(code));
  usedCodes.add(code);
  return code;
}

export async function migrateEventCodes(EventModel) {
  const events = await EventModel.find({}).select("_id eventCode").lean();
  const usedCodes = new Set(events.map((event) => event.eventCode));
  let updated = 0;

  for (const event of events) {
    const eventCode = generateUniqueEventCode(usedCodes);
    await EventModel.updateOne(
      { _id: event._id },
      { $set: { eventCode } }
    );
    updated += 1;
  }
  return { total: events.length, updated };
}

async function main() {
  const uri = process.env.SEED_MONGODB_URI || process.env.MONGODB_URI;
  if (!uri || !isSafeSeedDatabase(uri)) {
    console.error("Event-code migration blocked: use a local test/dev/demo MongoDB database.");
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(uri);
  try {
    const result = await migrateEventCodes(Event);
    console.info(`Event-code migration complete: ${result.updated} of ${result.total} events updated.`);
  } catch (error) {
    console.error(`Event-code migration failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

if (process.argv[1] && process.argv[1].endsWith("migrate-event-codes.js")) {
  await main();
}
