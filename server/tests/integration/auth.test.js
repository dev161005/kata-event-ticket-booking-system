import crypto from "node:crypto";
import express from "express";
import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
} from "vitest";
import { connectToDatabase } from "../../src/config/database.js";
import User from "../../src/models/user.model.js";
import User from "../../src/models/user.model.js";
import app from "../../src/app.js";
import { resetAuthRateLimits } from "../../src/middleware/auth-rate-limit.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

const testSecret = "phase3-integration-test-secret-0123456789";
const productionFrontendOrigin =
  "https://kata-event-ticket-booking-system-rl.vercel.app";
const registrationData = (overrides = {}) => ({
  name: "Morgan Example",
  email: "morgan@example.com",
  password: "correct-horse-42",
  ...overrides,
});
const login = (overrides = {}) =>
  request(app).post("/api/auth/login").send({
    email: "morgan@example.com",
    password: "correct-horse-42",
    ...overrides,
  });
const authorization = (token) => ({ Authorization: `Bearer ${token}` });
const decodeJwtPayload = (token) =>
  JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));

function createSignedToken(payload, secret = testSecret) {
  const encode = (value) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const body = encode(payload);
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${header}.${body}`)
    .digest("base64url");

  return `${header}.${body}.${signature}`;
}

async function createMiddlewareTestApp() {
  const [{ authenticate }, { requireAdmin }] = await Promise.all([
    import("../../src/middleware/authenticate.js"),
    import("../../src/middleware/require-admin.js"),
  ]);
  const middlewareApp = express();

  middlewareApp.use(express.json());
  middlewareApp.get("/protected", authenticate, (req, res) => {
    res.json({
      success: true,
      user: {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role,
      },
    });
  });
  middlewareApp.post(
    "/admin",
    authenticate,
    requireAdmin,
    (_req, res) => res.json({ success: true })
  );

  return middlewareApp;
}

async function createLoggedInUser() {
  await request(app).post("/api/auth/register").send(registrationData());
  const response = await login();
  return response.body.token;
}

let testDatabaseUri;
let middlewareApp;
let originalJwtSecret;
let originalJwtExpiresIn;
let originalLoginLimitMax;
let originalRegistrationLimitMax;

beforeAll(async () => {
  originalJwtSecret = process.env.JWT_SECRET;
  originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;
  originalLoginLimitMax = process.env.AUTH_LOGIN_RATE_LIMIT_MAX;
  originalRegistrationLimitMax =
    process.env.AUTH_REGISTRATION_RATE_LIMIT_MAX;
  process.env.AUTH_LOGIN_RATE_LIMIT_MAX = "3";
  process.env.AUTH_REGISTRATION_RATE_LIMIT_MAX = "3";
  process.env.JWT_SECRET = testSecret;
  process.env.JWT_EXPIRES_IN = "2h";
  testDatabaseUri = createTestDatabaseUri(
    inject("mongoBaseUri"),
    "eventbook_auth_test"
  );
  await connectToDatabase(testDatabaseUri);
  await User.init();
});

afterEach(async () => {
  resetAuthRateLimits();
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) =>
      collection.deleteMany({})
    )
  );
});

afterAll(async () => {
  await mongoose.disconnect();
  if (originalJwtSecret === undefined) {
    delete process.env.JWT_SECRET;
  } else {
    process.env.JWT_SECRET = originalJwtSecret;
  }
  if (originalJwtExpiresIn === undefined) {
    delete process.env.JWT_EXPIRES_IN;
  } else {
    process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;
  }
  if (originalLoginLimitMax === undefined) {
    delete process.env.AUTH_LOGIN_RATE_LIMIT_MAX;
  } else {
    process.env.AUTH_LOGIN_RATE_LIMIT_MAX = originalLoginLimitMax;
  }
  if (originalRegistrationLimitMax === undefined) {
    delete process.env.AUTH_REGISTRATION_RATE_LIMIT_MAX;
  } else {
    process.env.AUTH_REGISTRATION_RATE_LIMIT_MAX =
      originalRegistrationLimitMax;
  }
});

describe("POST /api/auth/register", () => {
  it("creates a user with normalized identity and a safe response", async () => {
    const response = await request(app).post("/api/auth/register").send(
      registrationData({
        name: "  Morgan Example  ",
        email: "  MORGAN@EXAMPLE.COM  ",
      })
    );

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      success: true,
      user: {
        name: "Morgan Example",
        email: "morgan@example.com",
        role: "user",
      },
    });
    expect(response.body.user).not.toHaveProperty("password");
    expect(response.body.token).toEqual(expect.any(String));
    expect(decodeJwtPayload(response.body.token)).toMatchObject({
      sub: response.body.user.id,
      role: "user",
    });

    const storedUser = await User.findOne({ email: "morgan@example.com" }).select(
      "+password"
    );
    expect(storedUser.password).not.toBe("correct-horse-42");
    expect(storedUser.password).toMatch(/^\$2[aby]\$\d\d\$/);
  });

  it("accepts registration from the production frontend origin", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .set("Origin", productionFrontendOrigin)
      .send(registrationData());

    expect(response.status).toBe(201);
    expect(response.headers["access-control-allow-origin"]).toBe(
      productionFrontendOrigin
    );
    expect(response.body.success).toBe(true);
  });

  it.each([
    ["name", { email: "morgan@example.com", password: "correct-horse-42" }],
    ["email", { name: "Morgan Example", password: "correct-horse-42" }],
    ["password", { name: "Morgan Example", email: "morgan@example.com" }],
  ])("rejects a missing %s", async (_field, body) => {
    const response = await request(app).post("/api/auth/register").send(body);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ success: false });
  });

  it("rejects invalid email addresses", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(registrationData({ email: "not-an-email" }));

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects passwords shorter than eight characters", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(registrationData({ password: "short" }));

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects passwords longer than bcrypt's safe input limit", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(registrationData({ password: "a".repeat(73) }));

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects duplicate email addresses", async () => {
    await request(app).post("/api/auth/register").send(registrationData());
    const response = await request(app)
      .post("/api/auth/register")
      .send(registrationData({ name: "Another Morgan" }));

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
  });

  it("does not allow public registration as admin", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(registrationData({ role: "admin" }));

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("user");
    expect(await User.countDocuments({ role: "admin" })).toBe(0);
  });

  it("rate limits repeated registration attempts", async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await request(app).post("/api/auth/register").send(
        registrationData({
          email: `limited-${attempt}@example.com`,
        })
      );
      expect([201, 400]).toContain(response.status);
    }

    const blocked = await request(app).post("/api/auth/register").send(
      registrationData({
        email: "limited-blocked@example.com",
      })
    );

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      message: "Too many registration attempts. Please try again later.",
    });
    expect(blocked.headers["retry-after"]).toBeDefined();
  });
});

describe("POST /api/auth/login", () => {
  beforeEach(async () => {
    await request(app).post("/api/auth/register").send(registrationData());
  });

  it("rate limits repeated login attempts", async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await login({ password: "wrong-password" });
      expect(response.status).toBe(401);
    }

    const blocked = await login({ password: "wrong-password" });

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      success: false,
      message: "Too many login attempts. Please try again later.",
    });
    expect(blocked.headers["retry-after"]).toBeDefined();
  });

  it("returns a signed JWT and safe user profile", async () => {
    const response = await login();

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      user: {
        email: "morgan@example.com",
        role: "user",
      },
    });
    expect(response.body.token).toEqual(expect.any(String));
    expect(response.body.user).not.toHaveProperty("password");
    expect(decodeJwtPayload(response.body.token)).toMatchObject({
      sub: response.body.user.id,
      role: "user",
    });
    expect(
      decodeJwtPayload(response.body.token).exp -
        decodeJwtPayload(response.body.token).iat
    ).toBe(7200);
  });

  it("returns the same generic error for an unknown email and a bad password", async () => {
    const wrongPassword = await login({ password: "incorrect-password" });
    const unknownEmail = await login({ email: "unknown@example.com" });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe("Invalid email or password");
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
  });

  it.each([
    ["email", { password: "correct-horse-42" }],
    ["password", { email: "morgan@example.com" }],
  ])("rejects a missing %s", async (_field, body) => {
    const response = await request(app).post("/api/auth/login").send(body);

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("rejects invalid email format", async () => {
    const response = await login({ email: "invalid" });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it("fails safely when JWT_SECRET is missing", async () => {
    const secret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    let response;
    try {
      response = await login();
    } finally {
      if (secret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = secret;
      }
    }

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      success: false,
      message: "Authentication is not configured",
    });
  });

  it("does not create an account when JWT signing is unavailable", async () => {
    const secret = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    let response;
    try {
      response = await request(app)
        .post("/api/auth/register")
        .send(registrationData({ email: "no-jwt@example.com" }));
    } finally {
      if (secret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = secret;
    }

    expect(response.status).toBe(503);
    expect(await User.exists({ email: "no-jwt@example.com" })).toBeNull();
  });

  it("fails safely when JWT_SECRET is too short", async () => {
    const secret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = "short";
    let response;
    try {
      response = await login();
    } finally {
      if (secret === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = secret;
      }
    }

    expect(response.status).toBe(503);
    expect(response.body.message).toBe("Authentication is not configured");
  });
});

describe("authentication middleware", () => {
  beforeAll(async () => {
    middlewareApp = await createMiddlewareTestApp();
  });

  it("accepts a valid token and attaches the database user to the request", async () => {
    const token = await createLoggedInUser();
    const response = await request(middlewareApp)
      .get("/protected")
      .set(authorization(token));

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      email: "morgan@example.com",
      role: "user",
    });
  });

  it.each([
    ["missing", undefined],
    ["invalid", "not-a-valid-jwt"],
    ["malformed Bearer", "Bearer"],
    ["unsupported scheme", "Basic abc.def.ghi"],
  ])("rejects a %s token", async (_description, header) => {
    const call = request(middlewareApp).get("/protected");
    if (header !== undefined) call.set("Authorization", header);
    const response = await call;

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });
  });

  it("rejects a validly formed JWT with an invalid signature", async () => {
    const token = createSignedToken(
      { sub: new mongoose.Types.ObjectId().toString(), role: "admin" },
      "different-test-secret-that-is-also-long-enough"
    );
    const response = await request(middlewareApp)
      .get("/protected")
      .set(authorization(token));

    expect(response.status).toBe(401);
  });

  it("rejects an expired token", async () => {
    await createLoginToken();
    const user = await User.findOne({ email: "morgan@example.com" });
    const now = Math.floor(Date.now() / 1000);
    const token = createSignedToken({
      sub: user.id,
      iat: now - 60,
      exp: now - 1,
      role: "user",
    });
    const response = await request(middlewareApp)
      .get("/protected")
      .set(authorization(token));

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });

  it("rejects a token when its user no longer exists", async () => {
    const token = await createLoggedInUser();
    await User.deleteOne({ email: "morgan@example.com" });

    const response = await request(middlewareApp)
      .get("/protected")
      .set(authorization(token));

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required");
  });
});

describe("admin authorization middleware", () => {
  beforeAll(async () => {
    middlewareApp = await createMiddlewareTestApp();
  });

  it("allows a user whose current database role is admin", async () => {
    await request(app)
      .post("/api/auth/register")
      .send(registrationData({ email: "admin@example.com" }));
    const loginResponse = await request(app)
      .post("/api/auth/login")
      .send({ email: "admin@example.com", password: "correct-horse-42" });
    await User.updateOne({ email: "admin@example.com" }, { role: "admin" });

    const response = await request(middlewareApp)
      .post("/admin")
      .set(authorization(loginResponse.body.token))
      .send({ role: "admin" });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
  });

  it("rejects a regular user even when the request body claims admin role", async () => {
    const token = await createLoggedInUser();
    const response = await request(middlewareApp)
      .post("/admin")
      .set(authorization(token))
      .send({ role: "admin" });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      success: false,
      message: "Admin access required",
    });
  });

  it("rejects unauthenticated admin access with 401", async () => {
    const response = await request(middlewareApp).post("/admin");

    expect(response.status).toBe(401);
  });
});

describe("GET /api/auth/me", () => {
  it("returns the authenticated database user without a password hash", async () => {
    const token = await createLoginToken();
    const response = await request(app)
      .get("/api/auth/me")
      .set(authorization(token));

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      user: {
        email: "morgan@example.com",
        role: "user",
      },
    });
    expect(response.body.user).not.toHaveProperty("password");
  });

  it("rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/auth/me");

    expect(response.status).toBe(401);
  });
});

async function createLoginToken() {
  await request(app).post("/api/auth/register").send(registrationData());
  const response = await login();
  return response.body.token;
}
