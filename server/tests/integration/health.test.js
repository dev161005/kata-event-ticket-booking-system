import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app.js";
import express from "express";
import { validateEnvironment } from "../../src/config/env.js";
import mongoose from "mongoose";

describe("GET /api/health", () => {
  it("returns the API health status", async () => {
    const response = await request(app).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      message: "EventBook API is running",
    });
  });

  it("keeps health and public contact configuration available without MongoDB", async () => {
    const originalUri = process.env.MONGODB_URI;
    process.env.MONGODB_URI = "";
    try {
      await mongoose.disconnect();
      const [health, events, contactConfig] = await Promise.all([
        request(app).get("/api/health"),
        request(app).get("/api/events"),
        request(app).get("/api/contact/config"),
      ]);

      expect(health.status).toBe(200);
      expect(events.status).toBe(503);
      expect(events.body).toEqual({
        success: false,
        message: "Database is temporarily unavailable",
      });
      expect(contactConfig.status).toBe(200);
    } finally {
      if (originalUri === undefined) delete process.env.MONGODB_URI;
      else process.env.MONGODB_URI = originalUri;
      await mongoose.disconnect();
    }
  });

  it("returns a centralized 404 response for unknown routes", async () => {
    const response = await request(app).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      success: false,
      message: "Route not found",
    });
  });

  it("adds security headers and removes the Express server signature", async () => {
    const response = await request(app).get("/api/health");

    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["referrer-policy"]).toBe("no-referrer");
    expect(response.headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'"
    );
    expect(response.headers["x-powered-by"]).toBeUndefined();
  });

  it("returns a safe 400 response for malformed JSON", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      success: false,
      message: "Malformed JSON request body",
    });
  });

  it("uses a safe production response for unexpected errors", async () => {
    const securityApp = express();
    securityApp.get("/error", () => {
      throw new Error("database-password=secret");
    });
    const { errorHandler } = await import("../../src/middleware/error-handler.js");
    securityApp.use(errorHandler);

    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    try {
      const response = await request(securityApp).get("/error");
      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        success: false,
        message: "Internal server error",
      });
      expect(JSON.stringify(response.body)).not.toContain("database-password");
    } finally {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    }
  });

  it("allows only the configured CORS origin", async () => {
    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173");
    expect(allowed.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173"
    );

    const denied = await request(app)
      .get("/api/health")
      .set("Origin", "https://not-allowed.example");
    expect(denied.status).toBe(403);
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("handles CORS preflight requests for the configured origin", async () => {
    const response = await request(app)
      .options("/api/health")
      .set("Origin", "http://localhost:5173")
      .set("Access-Control-Request-Method", "GET")
      .set("Access-Control-Request-Headers", "authorization,content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173"
    );
    expect(
      response.headers["access-control-allow-headers"].toLowerCase()
    ).toContain("authorization");
  });

  it("allows the production frontend to preflight the registration endpoint", async () => {
    const response = await request(app)
      .options("/api/auth/register")
      .set("Origin", "https://kata-event-ticket-booking-system-rl.vercel.app")
      .set("Access-Control-Request-Method", "POST")
      .set("Access-Control-Request-Headers", "authorization,content-type");

    expect(response.status).toBe(204);
    expect(response.headers["access-control-allow-origin"]).toBe(
      "https://kata-event-ticket-booking-system-rl.vercel.app"
    );
    expect(response.headers["access-control-allow-methods"]).toBe(
      "GET,POST,PUT,PATCH,DELETE,OPTIONS"
    );
    expect(
      response.headers["access-control-allow-headers"]
        .toLowerCase()
        .split(",")
        .map((header) => header.trim())
    ).toEqual(expect.arrayContaining(["authorization", "content-type"]));
    expect(response.headers["access-control-allow-credentials"]).toBeUndefined();
  });

  it("validates listener settings without requiring MongoDB or JWT at startup", () => {
    const original = {
      mongoUri: process.env.MONGODB_URI,
      jwtSecret: process.env.JWT_SECRET,
      port: process.env.PORT,
      clientUrl: process.env.CLIENT_URL,
    };

    try {
      delete process.env.MONGODB_URI;
      delete process.env.JWT_SECRET;
      expect(() => validateEnvironment()).not.toThrow();

      process.env.JWT_SECRET = "phase11-test-secret-0123456789-0123456789";
      process.env.PORT = "70000";
      expect(() => validateEnvironment()).toThrow(
        "PORT must be an integer"
      );

      process.env.PORT = "5000";
      process.env.CLIENT_URL = "not-a-url";
      expect(() => validateEnvironment()).toThrow(
        "CLIENT_URL must contain valid"
      );
    } finally {
      for (const [key, value] of Object.entries({
        MONGODB_URI: original.mongoUri,
        JWT_SECRET: original.jwtSecret,
        PORT: original.port,
        CLIENT_URL: original.clientUrl,
      })) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("does not require Razorpay credentials for application startup", () => {
    const names = [
      "MONGODB_URI",
      "JWT_SECRET",
      "PORT",
      "CLIENT_URL",
      "PAYMENT_PROVIDER",
      "PAYMENT_MODE",
      "RAZORPAY_KEY_ID",
      "RAZORPAY_KEY_SECRET",
      "RAZORPAY_WEBHOOK_SECRET",
    ];
    const original = Object.fromEntries(
      names.map((name) => [name, process.env[name]])
    );
    Object.assign(process.env, {
      MONGODB_URI: "mongodb://127.0.0.1:27017/eventbook",
      JWT_SECRET: "production-startup-test-secret-0123456789",
      PORT: "5000",
      CLIENT_URL: "http://localhost:5173",
    });
    for (const name of names.slice(4)) delete process.env[name];

    try {
      expect(() => validateEnvironment()).not.toThrow();
    } finally {
      for (const [name, value] of Object.entries(original)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
});
