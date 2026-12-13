import multer from "multer";

export const MAX_EVENT_IMAGE_SIZE = 4 * 1024 * 1024;

const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const eventImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_EVENT_IMAGE_SIZE, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new multer.MulterError("LIMIT_UNEXPECTED_FILE");
      error.message = "Only JPEG, PNG, WebP, and AVIF images are allowed";
      return callback(error);
    }
    return callback(null, true);
  },
});
