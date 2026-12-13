import { randomUUID } from "node:crypto";
import { v2 as cloudinary } from "cloudinary";

const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const allowedFolders = new Set([
  "eventbook/events",
  "eventbook/users",
  "eventbook/other",
]);
const publicIdPattern = /^eventbook\/(?:events|users|other)\/[a-zA-Z0-9_-]+$/;
const supportedTypes = {
  "image/jpeg": { extension: "jpg", signature: isJpeg },
  "image/png": { extension: "png", signature: isPng },
  "image/webp": { extension: "webp", signature: isWebp },
  "image/avif": { extension: "avif", signature: isAvif },
};

export class ImageStorageConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImageStorageConfigurationError";
    this.status = 503;
  }
}

export class ImageValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImageValidationError";
    this.status = 400;
  }
}

export class ImageStorageProviderError extends Error {
  constructor(message) {
    super(message);
    this.name = "ImageStorageProviderError";
    this.status = 502;
  }
}

function isJpeg(buffer) {
  return buffer.length >= 3
    && buffer[0] === 0xff
    && buffer[1] === 0xd8
    && buffer[2] === 0xff;
}

function isPng(buffer) {
  return buffer.length >= 8
    && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
}

function isWebp(buffer) {
  return buffer.length >= 12
    && buffer.toString("ascii", 0, 4) === "RIFF"
    && buffer.toString("ascii", 8, 12) === "WEBP";
}

function isAvif(buffer) {
  if (buffer.length < 16 || buffer.toString("ascii", 4, 8) !== "ftyp") return false;
  const end = Math.min(buffer.length, 64);
  for (let offset = 8; offset + 4 <= end; offset += 4) {
    const brand = buffer.toString("ascii", offset, offset + 4);
    if (brand === "avif" || brand === "avis") return true;
  }
  return false;
}

export function validateImageFile(file) {
  const type = supportedTypes[file?.mimetype];
  if (!type) {
    throw new ImageValidationError(
      "Unsupported image type. Only JPEG, PNG, WebP, and AVIF images are allowed"
    );
  }
  if (!Buffer.isBuffer(file.buffer)) {
    throw new ImageValidationError("Image file content is required");
  }
  if (Math.max(file.size || 0, file.buffer.length) > MAX_IMAGE_SIZE) {
    throw new ImageValidationError("Event image must be 4 MB or smaller");
  }
  if (!type.signature(file.buffer)) {
    throw new ImageValidationError("Image file content does not match its declared type");
  }
  return type.extension;
}

function getCloudinaryCredentials(environment) {
  const required = [
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ];
  const missing = required.filter(
    (name) => typeof environment[name] !== "string" || !environment[name].trim()
  );
  if (missing.length) {
    throw new ImageStorageConfigurationError(
      `Cloudinary is not configured. Set: ${missing.join(", ")}`
    );
  }

  return {
    cloud_name: environment.CLOUDINARY_CLOUD_NAME.trim(),
    api_key: environment.CLOUDINARY_API_KEY.trim(),
    api_secret: environment.CLOUDINARY_API_SECRET.trim(),
    secure: true,
  };
}

function uploadBuffer(client, buffer, options) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const fail = () => {
      if (settled) return;
      settled = true;
      reject(new ImageStorageProviderError("Cloudinary image upload failed"));
    };
    try {
      const uploadStream = client.uploader.upload_stream(options, (error, result) => {
        if (settled) return;
        if (error || !result?.secure_url || !result?.public_id) {
          fail();
          return;
        }
        settled = true;
        resolve(result);
      });
      uploadStream.on("error", fail);
      uploadStream.end(buffer);
    } catch {
      fail();
    }
  });
}

export function createCloudinaryImageStorage({
  env = process.env,
  client = cloudinary,
  randomId = randomUUID,
} = {}) {
  client.config(getCloudinaryCredentials(env));

  return {
    async uploadImage(file, {
      folder = "eventbook/events",
      publicId,
      overwrite = false,
    } = {}) {
      validateImageFile(file);
      if (!allowedFolders.has(folder)) {
        throw new ImageValidationError("Invalid image storage folder");
      }
      const managedPublicId = publicId || `${folder}/${randomId()}`;
      if (!publicIdPattern.test(managedPublicId)) {
        throw new ImageValidationError("Invalid Cloudinary image public ID");
      }

      const result = await uploadBuffer(client, file.buffer, {
        public_id: managedPublicId,
        resource_type: "image",
        overwrite: Boolean(overwrite),
        unique_filename: false,
        use_filename: false,
        allowed_formats: ["jpg", "jpeg", "png", "webp", "avif"],
      });

      let secureUrl;
      try {
        secureUrl = new URL(result.secure_url);
      } catch {
        throw new ImageStorageProviderError("Cloudinary returned an invalid image URL");
      }
      if (secureUrl.protocol !== "https:" || secureUrl.username || secureUrl.password) {
        throw new ImageStorageProviderError("Cloudinary returned an invalid image URL");
      }

      return {
        imageUrl: secureUrl.href,
        imagePublicId: result.public_id,
        imageSource: "cloudinary",
      };
    },

    async replaceImage({
      previousPublicId,
      nextPublicId,
      persist,
      canDeletePrevious,
    }) {
      if (typeof persist !== "function" || typeof canDeletePrevious !== "function") {
        throw new TypeError("Image replacement requires persistence and reference checks");
      }

      const result = await persist();
      if (previousPublicId && previousPublicId !== nextPublicId) {
        try {
          if (await canDeletePrevious(previousPublicId)) {
            await this.deleteImage(previousPublicId);
          }
        } catch (error) {
          console.error("Replaced Cloudinary image cleanup failed", error.message);
        }
      }
      return result;
    },

    async deleteImage(publicId) {
      if (typeof publicId !== "string" || !publicIdPattern.test(publicId)) return false;
      let result;
      try {
        result = await client.uploader.destroy(publicId, {
          resource_type: "image",
          invalidate: true,
        });
      } catch {
        throw new ImageStorageProviderError("Cloudinary image deletion failed");
      }
      if (result?.result === "ok") return true;
      if (result?.result === "not found") return false;
      throw new ImageStorageProviderError("Cloudinary image deletion failed");
    },
  };
}

let defaultStorage;

export function getCloudinaryImageStorage() {
  if (!defaultStorage) defaultStorage = createCloudinaryImageStorage();
  return defaultStorage;
}

export function uploadEventImage(file) {
  return getCloudinaryImageStorage().uploadImage(file);
}

export function deleteEventImage(imagePublicId) {
  return getCloudinaryImageStorage().deleteImage(imagePublicId);
}
