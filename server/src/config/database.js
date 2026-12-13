import mongoose from "mongoose";
import { env } from "./env.js";

let connectionPromise;

export async function connectToDatabase(uri = env.mongoUri, options = {}) {
  if (typeof uri !== "string" || uri.trim() === "") {
    throw new Error("MONGODB_URI is required to connect to MongoDB");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }
  if (mongoose.connection.readyState === 2 && connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
    ...options,
  })
    .then(() => {
      console.info("MongoDB connected successfully");
      return mongoose.connection;
    })
    .catch(() => {
      connectionPromise = undefined;
      console.error("MongoDB connection failed");
      throw new Error("Unable to connect to MongoDB");
    });

  return connectionPromise;
}
