import { describe, expect, it } from "vitest";
import { eventImageUpload, MAX_EVENT_IMAGE_SIZE } from "../../src/middleware/event-image-upload.js";

describe("event image upload middleware", () => {
  it("uses memory storage instead of the server filesystem", () => {
    expect(eventImageUpload.storage.constructor.name).toBe("MemoryStorage");
  });

  it("enforces the Vercel-compatible in-memory image size limit", () => {
    expect(MAX_EVENT_IMAGE_SIZE).toBe(4 * 1024 * 1024);
  });
});
