import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectToDatabase(uri = env.mongoUri, options = {}) {
  if (typeof uri !== "string" || uri.trim() === "") {
    throw new Error("MONGODB_URI is required to connect to MongoDB");
  }

  try {
    await mongoose.connect(uri, options);
    console.info("MongoDB connected successfully");
    return mongoose.connection;
  } catch {
    console.error("MongoDB connection failed");
    throw new Error("Unable to connect to MongoDB");
  }
}
