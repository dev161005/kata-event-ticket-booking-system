import fs from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { eventImageUpload, MAX_EVENT_IMAGE_SIZE } from "../../src/middleware/event-image-upload.js";

describe("event image upload middleware", () => {
  it("uses memory storage instead of the server filesystem", () => {
    expect(eventImageUpload.storage.constructor.name).toBe("MemoryStorage");
  });

  it("enforces the Vercel-compatible in-memory image size limit", () => {
    expect(MAX_EVENT_IMAGE_SIZE).toBe(4 * 1024 * 1024);
  });

  it("imports the Express app and upload middleware without initializing disk storage", async () => {
    const originalCloudinaryEnvironment = {
      CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
      CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
      CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    };
    process.env.CLOUDINARY_CLOUD_NAME = "";
    process.env.CLOUDINARY_API_KEY = "";
    process.env.CLOUDINARY_API_SECRET = "";

    vi.resetModules();
    const mkdirSync = vi.spyOn(fs, "mkdirSync").mockImplementation(() => {
      throw new Error("Local upload directory initialization is forbidden");
    });

    try {
      const [middleware, application] = await Promise.all([
        import("../../src/middleware/event-image-upload.js"),
        import("../../src/app.js"),
      ]);

      expect(middleware.eventImageUpload.storage.constructor.name).toBe(
        "MemoryStorage"
      );
      expect(application.default).toBeTypeOf("function");
      expect(mkdirSync).not.toHaveBeenCalled();
    } finally {
      mkdirSync.mockRestore();
      for (const [name, value] of Object.entries(originalCloudinaryEnvironment)) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  });
});
