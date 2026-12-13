import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
}));

vi.mock("../../src/config/database.js", () => ({
  connectToDatabase: mocks.connectToDatabase,
}));

import { requireDatabase } from "../../src/middleware/require-database.js";

const app = express();
app.get("/database", requireDatabase, (_request, response) => {
  response.json({ success: true });
});

beforeEach(() => {
  mocks.connectToDatabase.mockReset();
});

describe("database availability middleware", () => {
  it("returns a controlled 503 when MongoDB is unavailable", async () => {
    mocks.connectToDatabase.mockRejectedValue(new Error("connection failed"));

    const response = await request(app).get("/database");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: "Database is temporarily unavailable",
    });
  });

  it("continues only after the database connection is ready", async () => {
    mocks.connectToDatabase.mockResolvedValue({
      db: {
        admin: () => ({ ping: vi.fn().mockResolvedValue({ ok: 1 }) }),
      },
    });

    const response = await request(app).get("/database");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ success: true });
  });

  it("returns a controlled 503 when a cached connection cannot reach MongoDB", async () => {
    mocks.connectToDatabase.mockResolvedValue({
      db: {
        admin: () => ({ ping: vi.fn().mockRejectedValue(new Error("network down")) }),
      },
    });

    const response = await request(app).get("/database");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: "Database is temporarily unavailable",
    });
  });
});
