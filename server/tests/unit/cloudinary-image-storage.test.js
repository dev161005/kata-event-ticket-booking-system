import { Writable } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";

const cloudinaryMocks = vi.hoisted(() => ({
  config: vi.fn(),
  uploadStream: vi.fn(),
  destroy: vi.fn(),
}));

vi.mock("cloudinary", () => ({
  v2: {
    config: cloudinaryMocks.config,
    uploader: {
      upload_stream: cloudinaryMocks.uploadStream,
      destroy: cloudinaryMocks.destroy,
    },
  },
}));

import {
  createCloudinaryImageStorage,
  validateImageFile,
} from "../../src/services/cloudinary-image-storage.service.js";

const cloudinaryEnv = {
  CLOUDINARY_CLOUD_NAME: "eventbook",
  CLOUDINARY_API_KEY: "api-key",
  CLOUDINARY_API_SECRET: "api-secret",
};
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const pngFile = {
  buffer: png,
  mimetype: "image/png",
  size: png.length,
  originalname: "../../untrusted.png",
};

function installUploadResponse(response) {
  cloudinaryMocks.uploadStream.mockImplementation((_options, callback) =>
    new Writable({
      write(_chunk, _encoding, done) {
        done();
      },
      final(done) {
        callback(null, response);
        done();
      },
    })
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe("Cloudinary image storage", () => {
  it("uploads validated images under a unique managed ID and returns the secure URL", async () => {
    installUploadResponse({
      secure_url: "https://res.cloudinary.com/eventbook/image/upload/eventbook/events/id.png",
      public_id: "eventbook/events/unique-id",
    });
    const storage = createCloudinaryImageStorage({
      env: cloudinaryEnv,
      randomId: () => "unique-id",
    });

    const result = await storage.uploadImage(pngFile);

    expect(cloudinaryMocks.config).toHaveBeenCalledWith({
      cloud_name: "eventbook",
      api_key: "api-key",
      api_secret: "api-secret",
      secure: true,
    });
    expect(cloudinaryMocks.uploadStream).toHaveBeenCalledWith(
      expect.objectContaining({
        public_id: "eventbook/events/unique-id",
        resource_type: "image",
        overwrite: false,
      }),
      expect.any(Function)
    );
    expect(result).toEqual({
      imageUrl: "https://res.cloudinary.com/eventbook/image/upload/eventbook/events/id.png",
      imagePublicId: "eventbook/events/unique-id",
      imageSource: "cloudinary",
    });
  });

  it("accepts valid AVIF and rejects SVG, mismatched signatures, and oversized images", () => {
    const avif = Buffer.from([
      0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70,
      0x61, 0x76, 0x69, 0x66, 0, 0, 0, 0,
      0x61, 0x76, 0x69, 0x66,
    ]);

    expect(validateImageFile({
      buffer: avif,
      mimetype: "image/avif",
      size: avif.length,
    })).toBe("avif");
    expect(() => validateImageFile({
      buffer: Buffer.from("<svg/>"),
      mimetype: "image/svg+xml",
      size: 6,
    })).toThrow(/unsupported image type/i);
    expect(() => validateImageFile({
      ...pngFile,
      buffer: Buffer.from("not actually a png"),
    })).toThrow(/content does not match/i);
    expect(() => validateImageFile({
      ...pngFile,
      buffer: Buffer.concat([png, Buffer.alloc(4 * 1024 * 1024)]),
      size: 4 * 1024 * 1024 + png.length,
    })).toThrow(/4 mb or smaller/i);
  });

  it("rejects missing credentials before attempting an upload", () => {
    expect(() => createCloudinaryImageStorage({ env: {} })).toThrow(
      /CLOUDINARY_CLOUD_NAME.*CLOUDINARY_API_SECRET/
    );
    expect(cloudinaryMocks.uploadStream).not.toHaveBeenCalled();
  });

  it("returns a safe error when Cloudinary upload fails", async () => {
    cloudinaryMocks.uploadStream.mockImplementation((_options, callback) =>
      new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
        final(done) {
          callback(new Error("private provider details"));
          done();
        },
      })
    );
    const storage = createCloudinaryImageStorage({ env: cloudinaryEnv });

    await expect(storage.uploadImage(pngFile)).rejects.toMatchObject({
      message: "Cloudinary image upload failed",
      status: 502,
    });
  });

  it("deletes only managed Cloudinary public IDs and surfaces provider failures safely", async () => {
    cloudinaryMocks.destroy.mockResolvedValue({ result: "ok" });
    const storage = createCloudinaryImageStorage({ env: cloudinaryEnv });

    await expect(storage.deleteImage("eventbook/events/old-id")).resolves.toBe(true);
    expect(cloudinaryMocks.destroy).toHaveBeenCalledWith(
      "eventbook/events/old-id",
      { resource_type: "image", invalidate: true }
    );
    await expect(storage.deleteImage("other-account/image-id")).resolves.toBe(false);

    cloudinaryMocks.destroy.mockRejectedValue(new Error("private provider details"));
    await expect(storage.deleteImage("eventbook/events/old-id")).rejects.toMatchObject({
      message: "Cloudinary image deletion failed",
      status: 502,
    });
  });

  it("deletes a replaced image only after persistence succeeds", async () => {
    const calls = [];
    cloudinaryMocks.destroy.mockImplementation(async () => {
      calls.push("delete");
      return { result: "ok" };
    });
    const storage = createCloudinaryImageStorage({ env: cloudinaryEnv });
    const persist = vi.fn(async () => {
      calls.push("persist");
      return { saved: true };
    });

    await expect(storage.replaceImage({
      previousPublicId: "eventbook/events/old-id",
      nextPublicId: "eventbook/events/new-id",
      persist,
      canDeletePrevious: async () => true,
    })).resolves.toEqual({ saved: true });

    expect(calls).toEqual(["persist", "delete"]);
    persist.mockRejectedValueOnce(new Error("database unavailable"));
    await expect(storage.replaceImage({
      previousPublicId: "eventbook/events/old-id",
      nextPublicId: "eventbook/events/new-id",
      persist,
      canDeletePrevious: async () => true,
    })).rejects.toThrow("database unavailable");
    expect(cloudinaryMocks.destroy).toHaveBeenCalledOnce();
  });
});
