import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
} from "vitest";

import app from "../../src/app.js";
import { connectToDatabase } from "../../src/config/database.js";
import ContactMessage from "../../src/models/contact-message.model.js";
import EmailLog from "../../src/models/email-log.model.js";
import User from "../../src/models/user.model.js";
import { generateAuthToken } from "../../src/utils/auth-token.js";
import { resetContactRateLimits } from "../../src/middleware/contact-rate-limit.js";
import { createTestDatabaseUri } from "../helpers/database-uri.js";

let testDatabaseUri;
let originalEnvironment;

beforeAll(async () => {
  originalEnvironment = {
    JWT_SECRET: process.env.JWT_SECRET,
    EMAIL_ENABLED: process.env.EMAIL_ENABLED,
    ADMIN_NOTIFICATION_EMAILS: process.env.ADMIN_NOTIFICATION_EMAILS,
  };
  process.env.JWT_SECRET = "phase16-contact-test-secret-0123456789";
  process.env.EMAIL_ENABLED = "true";
  process.env.EMAIL_HOST = "smtp.example.test";
  process.env.EMAIL_PORT = "587";
  process.env.EMAIL_USER = "support@example.test";
  process.env.EMAIL_PASSWORD = "test-app-password";
  process.env.EMAIL_FROM = "EventBook <support@example.test>";
  process.env.ADMIN_NOTIFICATION_EMAILS = "admin@example.test";
  process.env.SUPPORT_EMAILS = "admin@example.test";
  process.env.CONTACT_RATE_LIMIT_MAX = "2";
  testDatabaseUri = createTestDatabaseUri(inject("mongoBaseUri"), "eventbook_contact_test");
  await connectToDatabase(testDatabaseUri);
  await Promise.all([
    User.init(),
    ContactMessage.init(),
    EmailLog.init(),
  ]);
});

beforeEach(async () => {
  resetContactRateLimits();
  process.env.EMAIL_ENABLED = "true";
  await Promise.all([
    User.deleteMany({}),
    ContactMessage.deleteMany({}),
    EmailLog.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  for (const [name, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("Phase 16 contact API", () => {
  it("submits and persists a guest contact message with a unique reference", async () => {
    const first = await request(app).post("/api/contact").send({
      name: "Asha <b>",
      email: "asha@example.test",
      subject: "General Inquiry",
      bookingReference: "EVT-123",
      message: "Please help me find an upcoming technology event.",
    });

    expect(first.status).toBe(201);
    expect(first.body.success).toBe(true);
    expect(first.body.referenceNumber).toMatch(/^EB-CNT-/);

    const saved = await ContactMessage.findOne({
      referenceNumber: first.body.referenceNumber,
    });
    expect(saved).not.toBeNull();
    expect(saved.name).toBe("Asha &lt;b&gt;");
    expect(saved.status).toBe("NEW");

    const acknowledgment = await EmailLog.findOne({
      idempotencyKey: `contact-ack-${saved.id}`,
    });
    expect(acknowledgment.recipient).toBe("asha@example.test");
  });

  it("rejects invalid contact fields", async () => {
    const response = await request(app).post("/api/contact").send({
      name: "",
      email: "not-an-email",
      subject: "Unknown",
      message: "short",
    });
    expect(response.status).toBe(400);
    expect(response.body.errors).toBeDefined();
  });

  it("allows admins to list and update contact messages", async () => {
    const admin = await User.create({
      name: "Support Admin",
      email: "admin@example.test",
      password: "test-password-hash",
      role: "admin",
    });
    const user = await User.create({
      name: "Guest User",
      email: "guest@example.test",
      password: "test-password-hash",
    });
    const message = await ContactMessage.create({
      name: "Guest User",
      email: "guest@example.test",
      subject: "Payment Issue",
      bookingReference: "507f1f77bcf86cd799439011",
      message: "My payment succeeded but my booking is still pending.",
      referenceNumber: "EB-CNT-TEST123",
      status: "NEW",
    });

    const denied = await request(app)
      .get("/api/contact/admin")
      .set("Authorization", `Bearer ${generateAuthToken(user)}`);
    expect(denied.status).toBe(403);

    const listed = await request(app)
      .get("/api/contact/admin?search=guest&status=NEW&subject=Payment%20Issue")
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`);
    expect(listed.status).toBe(200);
    expect(listed.body.messages).toHaveLength(1);

    const updated = await request(app)
      .patch(`/api/contact/admin/${message.id}/status`)
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`)
      .send({ status: "IN_PROGRESS" });
    expect(updated.status).toBe(200);
    expect(updated.body.message.status).toBe("IN_PROGRESS");
  });

  it("generates unique references and submits even when email delivery is disabled", async () => {
    process.env.EMAIL_ENABLED = "false";
    const payload = {
      name: "Same Customer",
      email: "same@example.test",
      subject: "General Inquiry",
      message: "Please send information about upcoming events.",
    };
    const first = await request(app).post("/api/contact").send(payload);
    const second = await request(app).post("/api/contact").send(payload);
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    expect(first.body.referenceNumber).not.toBe(second.body.referenceNumber);
  });

  it("rate limits excessive contact submissions", async () => {
    const payload = {
      name: "Rate Test",
      email: "rate@example.test",
      subject: "Other",
      message: "This is a valid support message.",
    };
    expect((await request(app).post("/api/contact").send(payload)).status).toBe(201);
    expect((await request(app).post("/api/contact").send(payload)).status).toBe(201);
    expect((await request(app).post("/api/contact").send(payload)).status).toBe(429);
  });

  it("rejects invalid admin status updates", async () => {
    const admin = await User.create({
      name: "Support Admin",
      email: "admin-status@example.test",
      password: "test-password-hash",
      role: "admin",
    });
    const message = await ContactMessage.create({
      name: "Guest",
      email: "guest-status@example.test",
      subject: "Other",
      message: "This is a valid support message.",
      referenceNumber: "EB-CNT-INVALIDSTATUS",
      status: "NEW",
    });
    const response = await request(app)
      .patch(`/api/contact/admin/${message.id}/status`)
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`)
      .send({ status: "CLOSED" });
    expect(response.status).toBe(400);
  });

  it("appends status and remark history and queues a deduplicated customer update email", async () => {
    const admin = await User.create({
      name: "Support Admin",
      email: "phase19-admin@example.test",
      password: "test-password-hash",
      role: "admin",
    });
    const message = await ContactMessage.create({
      name: "Prince",
      email: "prince@example.test",
      subject: "Booking Issue",
      message: "Please help with my booking.",
      referenceNumber: "EB-CNT-PHASE19",
      status: "NEW",
    });

    const updated = await request(app)
      .patch(`/api/contact/admin/${message.id}/status`)
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`)
      .send({
        status: "IN_PROGRESS",
        remark: "Our support team is investigating.",
        idempotencyKey: "phase19-update-1",
      });

    expect(updated.status).toBe(200);
    expect(updated.body.message.status).toBe("IN_PROGRESS");
    expect(updated.body.message.remarks).toHaveLength(1);
    expect(updated.body.message.remarks[0].message).toBe("Our support team is investigating.");
    expect(updated.body.message.remarks[0].adminId.toString()).toBe(admin.id);
    expect(updated.body.message.statusHistory).toHaveLength(1);

    const email = await EmailLog.findOne({
      idempotencyKey: `contact-update-${message.id}-phase19-update-1`,
    });
    expect(email).not.toBeNull();
    expect(email.recipient).toBe("prince@example.test");
    expect(email.subject).toBe("Update on Your EventBook Support Request");

    const retried = await request(app)
      .patch(`/api/contact/admin/${message.id}/status`)
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`)
      .send({
        status: "IN_PROGRESS",
        remark: "Our support team is investigating.",
        idempotencyKey: "phase19-update-1",
      });
    expect(retried.status).toBe(200);
    expect(retried.body.changed).toBe(false);
    expect((await ContactMessage.findById(message.id)).remarks).toHaveLength(1);
    expect(await EmailLog.countDocuments({
      idempotencyKey: `contact-update-${message.id}-phase19-update-1`,
    })).toBe(1);
  });

  it("does not change or notify for no-op updates and rejects oversized remarks", async () => {
    const admin = await User.create({
      name: "Support Admin",
      email: "phase19-noop@example.test",
      password: "test-password-hash",
      role: "admin",
    });
    const message = await ContactMessage.create({
      name: "Prince",
      email: "prince-noop@example.test",
      subject: "Other",
      message: "This is a valid support message.",
      referenceNumber: "EB-CNT-PHASE19-NOOP",
      status: "IN_PROGRESS",
    });

    const noOp = await request(app)
      .patch(`/api/contact/admin/${message.id}/status`)
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`)
      .send({ status: "IN_PROGRESS" });
    expect(noOp.status).toBe(200);
    expect(noOp.body.changed).toBe(false);
    expect(await EmailLog.countDocuments({ recipient: "prince-noop@example.test" })).toBe(0);

    const oversized = await request(app)
      .patch(`/api/contact/admin/${message.id}/status`)
      .set("Authorization", `Bearer ${generateAuthToken(admin)}`)
      .send({ status: "RESOLVED", remark: "x".repeat(2001) });
    expect(oversized.status).toBe(400);
  });
});
