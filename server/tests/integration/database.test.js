import mongoose from "mongoose";
import {
  afterEach,
  beforeAll,
  describe,
  expect,
  inject,
  it,
  vi,
} from "vitest";
import { connectToDatabase } from "../../src/config/database.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";
let testDatabaseUri;

beforeAll(async () => {
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_connection_test"
  );
});

afterEach(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
  vi.restoreAllMocks();
});

describe("MongoDB connection", () => {
  it("connects to an isolated test database", async () => {
    const log = vi.spyOn(console, "info").mockImplementation(() => {});
    const connect = vi.spyOn(mongoose, "connect");
    await Promise.all([
      connectToDatabase(testDatabaseUri),
      connectToDatabase(testDatabaseUri),
    ]);

    expect(mongoose.connection.readyState).toBe(1);
    expect(mongoose.connection.name).toBe("eventbook_connection_test");
    expect(connect).toHaveBeenCalledOnce();
    expect(log).toHaveBeenCalledWith("MongoDB connected successfully");
  });

  it("rejects a missing MongoDB URI", async () => {
    await expect(connectToDatabase("")).rejects.toThrow(
      "MONGODB_URI is required to connect to MongoDB"
    );
    expect(mongoose.connection.readyState).toBe(0);
  });

  it("reports connection failures without logging credentials", async () => {
    const errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
    const uri = "mongodb://user:secret@127.0.0.1:1/eventbook_connection_test";

    await expect(
      connectToDatabase(uri, { serverSelectionTimeoutMS: 200 })
    ).rejects.toThrow("Unable to connect to MongoDB");

    expect(errorLog).toHaveBeenCalledWith("MongoDB connection failed");
    expect(JSON.stringify(errorLog.mock.calls)).not.toContain("secret");
    expect(mongoose.connection.readyState).toBe(0);
  });
});
