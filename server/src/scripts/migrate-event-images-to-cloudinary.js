import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { connectToDatabase } from "../config/database.js";
import Event from "../models/event.model.js";
import { getCloudinaryImageStorage } from "../services/cloudinary-image-storage.service.js";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const legacyUploadDirectory = path.resolve(scriptDirectory, "../../uploads/events");
const legacyUrlPrefix = "/uploads/events/";
const MAX_IMAGE_SIZE = 4 * 1024 * 1024;
const mimeByExtension = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

function getLegacyFilename(imageUrl) {
  if (typeof imageUrl !== "string" || !imageUrl.startsWith(legacyUrlPrefix)) {
    throw new Error("Unsupported legacy event image URL");
  }
  let filename;
  try {
    filename = decodeURIComponent(imageUrl.slice(legacyUrlPrefix.length));
  } catch {
    throw new Error("Legacy event image URL has invalid encoding");
  }
  if (
    filename !== path.basename(filename)
    || !/^event-\d+-[a-f0-9]+\.(?:jpe?g|png|webp|avif)$/i.test(filename)
  ) {
    throw new Error("Legacy event image URL contains an unsupported file name");
  }
  return filename;
}

function isSafePublicHttpsUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && !url.hash
      && !/^(?:localhost|.*\.localhost|.*\.local|.*\.internal)$/.test(host)
      && !/^(?:127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)
      && !/^172\.(?:1[6-9]|2\d|3[01])\./.test(host)
      && !host.includes(":");
  } catch {
    return false;
  }
}

function getMigrationPublicId(imageUrl) {
  const digest = createHash("sha256").update(imageUrl).digest("hex");
  return `eventbook/events/migrated-${digest}`;
}

function getLogImageLocation(imageUrl) {
  try {
    const url = new URL(imageUrl);
    return `${url.origin}${url.pathname}`;
  } catch {
    return imageUrl;
  }
}

async function readRemoteImage(url, fetchImpl) {
  if (!isSafePublicHttpsUrl(url)) {
    throw new Error("R2 image URL must be a public HTTPS URL");
  }
  let response;
  try {
    response = await fetchImpl(url);
  } catch {
    throw new Error("Unable to fetch the existing R2 image");
  }
  if (!response.ok) throw new Error(`R2 image fetch failed with status ${response.status}`);
  const contentType = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(contentType)) {
    throw new Error("R2 image has an unsupported content type");
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_SIZE) {
    throw new Error("R2 image must be 4 MB or smaller");
  }

  const chunks = [];
  let size = 0;
  if (response.body?.getReader) {
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_IMAGE_SIZE) {
          await reader.cancel();
          throw new Error("R2 image must be 4 MB or smaller");
        }
        chunks.push(Buffer.from(value));
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > MAX_IMAGE_SIZE) throw new Error("R2 image must be 4 MB or smaller");
    chunks.push(buffer);
    size = buffer.length;
  }

  return {
    buffer: Buffer.concat(chunks, size),
    mimetype: contentType,
    size,
    originalname: "r2-event-image",
  };
}

async function readLegacyLocalImage(imageUrl, directory) {
  const filename = getLegacyFilename(imageUrl);
  return readLocalImageFile(filename, directory);
}

async function readLocalImageFile(filename, directory) {
  if (filename !== path.basename(filename)) {
    throw new Error("Local event image path is invalid");
  }
  const extension = path.extname(filename).toLowerCase();
  if (!mimeByExtension[extension]) {
    throw new Error("Local event image has an unsupported file extension");
  }
  const buffer = await readFile(path.join(directory, filename));
  if (buffer.length > MAX_IMAGE_SIZE) throw new Error("Legacy event image must be 4 MB or smaller");
  return {
    buffer,
    mimetype: mimeByExtension[extension],
    size: buffer.length,
    originalname: filename,
  };
}

export async function migrateR2EventImages({
  EventModel = Event,
  storage = getCloudinaryImageStorage(),
  fetchImpl = fetch,
  logger = console,
  directory = legacyUploadDirectory,
} = {}) {
  const sourceEvents = await EventModel.find({
    $or: [
      {
        imageSource: "cloudflare-r2",
        imagePublicId: { $in: [null, ""] },
      },
      {
        imageUrl: { $regex: "^/uploads/events/" },
      },
    ],
  });
  const urls = [...new Set(sourceEvents.map((event) => event.imageUrl).filter(Boolean))];
  const referencedUrls = new Set(urls);
  let migratedCount = 0;
  let failedCount = 0;
  let unreferencedUploadedCount = 0;

  for (const oldImageUrl of urls) {
    let uploaded;
    let databaseWriteStarted = false;
    try {
      const file = oldImageUrl.startsWith(legacyUrlPrefix)
        ? await readLegacyLocalImage(oldImageUrl, directory)
        : await readRemoteImage(oldImageUrl, fetchImpl);
      uploaded = await storage.uploadImage(file, {
        publicId: getMigrationPublicId(oldImageUrl),
        overwrite: true,
      });
      if (!isSafePublicHttpsUrl(uploaded.imageUrl)) {
        throw new Error("Cloudinary returned an invalid public image URL");
      }
      const verification = await fetchImpl(uploaded.imageUrl, { method: "HEAD" });
      if (!verification.ok) {
        throw new Error(`Cloudinary image verification failed with status ${verification.status}`);
      }

      databaseWriteStarted = true;
      const result = await EventModel.updateMany(
        {
          imageUrl: oldImageUrl,
          ...(oldImageUrl.startsWith(legacyUrlPrefix)
            ? {}
            : {
                imageSource: "cloudflare-r2",
                imagePublicId: { $in: [null, ""] },
              }),
        },
        {
          $set: {
            imageUrl: uploaded.imageUrl,
            imagePublicId: uploaded.imagePublicId,
            imageSource: "cloudinary",
          },
        }
      );
      if (!result.matchedCount) {
        throw new Error("No matching events remained to update");
      }
      migratedCount += 1;
      logger.info(`Migrated existing event image ${getLogImageLocation(oldImageUrl)}`);
    } catch (error) {
      failedCount += 1;
      logger.error(`Failed to migrate existing event image ${getLogImageLocation(oldImageUrl)}: ${error.message}`);
      if (uploaded?.imagePublicId && !databaseWriteStarted) {
        try {
          await storage.deleteImage(uploaded.imagePublicId);
        } catch (cleanupError) {
          logger.error(`Failed to clean up incomplete Cloudinary migration: ${cleanupError.message}`);
        }
      }
    }
  }

  let localFiles = [];
  try {
    localFiles = await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  for (const entry of localFiles) {
    if (!entry.isFile() || !mimeByExtension[path.extname(entry.name).toLowerCase()]) continue;
    const localUrl = `${legacyUrlPrefix}${entry.name}`;
    if (referencedUrls.has(localUrl)) continue;

    let uploaded;
    try {
      const file = await readLocalImageFile(entry.name, directory);
      uploaded = await storage.uploadImage(file, {
        publicId: getMigrationPublicId(localUrl),
        overwrite: true,
      });
      if (!isSafePublicHttpsUrl(uploaded.imageUrl)) {
        throw new Error("Cloudinary returned an invalid public image URL");
      }
      const verification = await fetchImpl(uploaded.imageUrl, { method: "HEAD" });
      if (!verification.ok) {
        throw new Error(`Cloudinary image verification failed with status ${verification.status}`);
      }
      unreferencedUploadedCount += 1;
      logger.info(`Uploaded unreferenced local image ${entry.name}: ${uploaded.imageUrl}`);
    } catch (error) {
      failedCount += 1;
      logger.error(`Failed to upload unreferenced local image ${entry.name}: ${error.message}`);
      if (uploaded?.imagePublicId) {
        try {
          await storage.deleteImage(uploaded.imagePublicId);
        } catch (cleanupError) {
          logger.error(`Failed to clean up incomplete Cloudinary upload: ${cleanupError.message}`);
        }
      }
    }
  }

  return { migratedCount, failedCount, unreferencedUploadedCount };
}

async function runMigration() {
  const storage = getCloudinaryImageStorage();
  await connectToDatabase();
  try {
    const result = await migrateR2EventImages({ storage });
    console.info(
      `Cloudinary image migration finished: ${result.migratedCount} records migrated, ${result.unreferencedUploadedCount} unreferenced local files uploaded, ${result.failedCount} failed.`
    );
    if (result.failedCount) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

const invokedScript = process.argv[1]
  ? pathToFileURL(path.resolve(process.argv[1])).href
  : "";
if (invokedScript === import.meta.url) {
  if (!process.argv.includes("--confirm")) {
    console.error(
      "This migration writes images to Cloudinary and updates MongoDB. Verify the target and backup, then rerun with --confirm."
    );
    process.exitCode = 2;
  } else {
    runMigration().catch((error) => {
      console.error(`Cloudinary image migration failed: ${error.message}`);
      process.exitCode = 1;
    });
  }
}
