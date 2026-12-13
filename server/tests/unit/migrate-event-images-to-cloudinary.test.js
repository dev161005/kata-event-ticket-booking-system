import { createHash } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { migrateR2EventImages } from "../../src/scripts/migrate-event-images-to-cloudinary.js";

const oldUrl = "https://images.example.test/eventbook/events/old.png";
const secureUrl = "https://res.cloudinary.com/eventbook/image/upload/eventbook/events/migrated.png";
const publicId = `eventbook/events/migrated-${createHash("sha256").update(oldUrl).digest("hex")}`;
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const temporaryDirectories = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) =>
    rm(directory, { recursive: true, force: true })
  ));
});

async function createEmptyDirectory() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "eventbook-cloudinary-empty-"));
  temporaryDirectories.push(directory);
  return directory;
}

function response({ ok = true, contentType = "image/png", body = png } = {}) {
  return {
    ok,
    status: ok ? 200 : 403,
    headers: { get: () => contentType },
    arrayBuffer: async () => body.buffer.slice(
      body.byteOffset,
      body.byteOffset + body.byteLength
    ),
  };
}

function makeEvents() {
  return [
    { _id: "event-one", imageUrl: oldUrl, imageSource: "cloudflare-r2" },
    { _id: "event-two", imageUrl: oldUrl, imageSource: "cloudflare-r2" },
  ];
}

function makeEventModel(events) {
  return {
    find: vi.fn(async () => events.filter((event) =>
      event.imageSource === "cloudflare-r2" && !event.imagePublicId
    )),
    updateMany: vi.fn(async (filter, update) => {
      const matching = events.filter((event) =>
        event.imageUrl === filter.imageUrl
        && (!filter.imageSource || event.imageSource === filter.imageSource)
        && !event.imagePublicId
      );
      for (const event of matching) Object.assign(event, update.$set);
      return { matchedCount: matching.length };
    }),
  };
}

describe("Cloudflare R2 to Cloudinary migration", () => {
  it("migrates each distinct URL once, verifies delivery, preserves associations, and is idempotent", async () => {
    const events = makeEvents();
    const EventModel = makeEventModel(events);
    const storage = {
      uploadImage: vi.fn().mockResolvedValue({
        imageUrl: secureUrl,
        imagePublicId: publicId,
        imageSource: "cloudinary",
      }),
    };
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(response())
      .mockResolvedValueOnce(response());
    const logger = { info: vi.fn(), error: vi.fn() };
    const directory = await createEmptyDirectory();

    const firstRun = await migrateR2EventImages({
      EventModel,
      storage,
      fetchImpl,
      logger,
      directory,
    });
    const secondRun = await migrateR2EventImages({
      EventModel,
      storage,
      fetchImpl,
      logger,
      directory,
    });

    expect(firstRun).toEqual({
      migratedCount: 1,
      failedCount: 0,
      unreferencedUploadedCount: 0,
    });
    expect(secondRun).toEqual({
      migratedCount: 0,
      failedCount: 0,
      unreferencedUploadedCount: 0,
    });
    expect(storage.uploadImage).toHaveBeenCalledOnce();
    expect(storage.uploadImage).toHaveBeenCalledWith(
      expect.objectContaining({ buffer: png, mimetype: "image/png" }),
      expect.objectContaining({ publicId: expect.stringMatching(/^eventbook\/events\/migrated-[a-f0-9]{64}$/) })
    );
    expect(fetchImpl).toHaveBeenLastCalledWith(secureUrl, { method: "HEAD" });
    expect(events).toEqual([
      expect.objectContaining({ imageUrl: secureUrl, imagePublicId: publicId, imageSource: "cloudinary" }),
      expect.objectContaining({ imageUrl: secureUrl, imagePublicId: publicId, imageSource: "cloudinary" }),
    ]);
  });

  it("logs inaccessible originals without changing their event records", async () => {
    const events = makeEvents();
    const EventModel = makeEventModel(events);
    const storage = { uploadImage: vi.fn() };
    const fetchImpl = vi.fn().mockResolvedValue(response({ ok: false }));
    const logger = { info: vi.fn(), error: vi.fn() };
    const directory = await createEmptyDirectory();

    const result = await migrateR2EventImages({
      EventModel,
      storage,
      fetchImpl,
      logger,
      directory,
    });

    expect(result).toEqual({
      migratedCount: 0,
      failedCount: 1,
      unreferencedUploadedCount: 0,
    });
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining(oldUrl));
    expect(storage.uploadImage).not.toHaveBeenCalled();
    expect(events[0].imageUrl).toBe(oldUrl);
  });

  it("uploads unreferenced local images with a stable ID and leaves the original file in place", async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), "eventbook-cloudinary-local-"));
    temporaryDirectories.push(directory);
    const filename = "event-1797138360869-e88944d7aba2564e.png";
    await writeFile(path.join(directory, filename), png);
    const EventModel = { find: vi.fn().mockResolvedValue([]), updateMany: vi.fn() };
    const storage = {
      uploadImage: vi.fn().mockResolvedValue({
        imageUrl: secureUrl,
        imagePublicId: publicId,
        imageSource: "cloudinary",
      }),
    };
    const fetchImpl = vi.fn().mockResolvedValue(response());
    const logger = { info: vi.fn(), error: vi.fn() };

    const firstRun = await migrateR2EventImages({
      EventModel,
      storage,
      fetchImpl,
      logger,
      directory,
    });
    const secondRun = await migrateR2EventImages({
      EventModel,
      storage,
      fetchImpl,
      logger,
      directory,
    });

    expect(firstRun).toEqual({
      migratedCount: 0,
      failedCount: 0,
      unreferencedUploadedCount: 1,
    });
    expect(secondRun.unreferencedUploadedCount).toBe(1);
    expect(storage.uploadImage).toHaveBeenCalledTimes(2);
    expect(storage.uploadImage.mock.calls[0][1]).toEqual({
      publicId: `eventbook/events/migrated-${createHash("sha256")
        .update(`/uploads/events/${filename}`)
        .digest("hex")}`,
      overwrite: true,
    });
    expect(storage.uploadImage.mock.calls[1][1]).toEqual(storage.uploadImage.mock.calls[0][1]);
    expect(EventModel.updateMany).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith(
      expect.stringContaining(secureUrl)
    );
  });
});
