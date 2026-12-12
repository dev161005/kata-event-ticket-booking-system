import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import { hashPassword } from "../utils/password.js";
import { isSafeSeedDatabase } from "./seed-events.js";

async function main() {
  const uri = process.env.SEED_MONGODB_URI || process.env.MONGODB_URI;
  const email = process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.DEMO_ADMIN_PASSWORD;

  if (!uri || !isSafeSeedDatabase(uri)) {
    console.error("Demo admin provisioning blocked: use a local test/dev/demo MongoDB database.");
    process.exitCode = 1;
    return;
  }
  if (!email || !password || password.length < 8) {
    console.error("DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD (minimum 8 characters) are required.");
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(uri);
  try {
    const existing = await User.findOne({ email }).select("+password");
    if (existing) {
      existing.name = existing.name || "EventBook Admin";
      existing.password = await hashPassword(password);
      existing.role = "admin";
      await existing.save();
      console.info(`Demo admin updated: ${email}`);
    } else {
      await User.create({
        name: "EventBook Admin",
        email,
        password: await hashPassword(password),
        role: "admin",
      });
      console.info(`Demo admin created: ${email}`);
    }
  } catch (error) {
    console.error(`Demo admin provisioning failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

await main();
