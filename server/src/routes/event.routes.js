import { Router } from "express";
import {
  addSeats,
  create,
  deleteUploadedImage,
  getById,
  list,
  remove,
  searchImage,
  update,
} from "../controllers/event.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/require-admin.js";
import { eventImageUpload } from "../middleware/event-image-upload.js";
import { uploadEventImage } from "../services/cloudinary-image-storage.service.js";

const router = Router();

router.get("/", list);
router.post(
  "/upload-image",
  authenticate,
  requireAdmin,
  eventImageUpload.single("image"),
  async (req, res, next) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Event image is required",
      });
    }
    try {
      const image = await uploadEventImage(req.file);
      return res.status(201).json({
        success: true,
        ...image,
        imageAlt: "Uploaded event image",
      });
    } catch (error) {
      return next(error);
    }
  }
);
router.delete("/upload-image", authenticate, requireAdmin, deleteUploadedImage);
router.post("/image-search", authenticate, requireAdmin, searchImage);
router.get("/:id", getById);
router.post("/", authenticate, requireAdmin, create);
router.put("/:id", authenticate, requireAdmin, update);
router.delete("/:id", authenticate, requireAdmin, remove);
router.post("/:id/add-seats", authenticate, requireAdmin, addSeats);

export default router;
