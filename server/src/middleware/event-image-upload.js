import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";

const uploadDirectory = path.resolve(process.cwd(), "uploads", "events");
fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    const extensionByMime = {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
    };
    callback(
      null,
      `event-${Date.now()}-${crypto.randomBytes(8).toString("hex")}${extensionByMime[file.mimetype] || ""}`
    );
  },
});

export const eventImageUpload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new multer.MulterError("LIMIT_UNEXPECTED_FILE");
      error.message = "Only JPG, JPEG, PNG, and WebP images are allowed";
      return callback(error);
    }
    return callback(null, true);
  },
});

export function removeUploadedEventImage(imageUrl) {
  if (typeof imageUrl !== "string" || !imageUrl.startsWith("/uploads/events/")) return;
  const filename = path.basename(imageUrl);
  const resolved = path.resolve(uploadDirectory, filename);
  if (!resolved.startsWith(`${uploadDirectory}${path.sep}`)) return;
  fs.unlink(resolved, (error) => {
    if (error && error.code !== "ENOENT") {
      console.error("Uploaded event image cleanup failed");
    }
  });
}
