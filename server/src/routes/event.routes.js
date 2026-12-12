import { Router } from "express";
import {
  addSeats,
  create,
  getById,
  list,
  remove,
  searchImage,
  update,
} from "../controllers/event.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/require-admin.js";
import { eventImageUpload } from "../middleware/event-image-upload.js";

const router = Router();

router.get("/", list);
router.post(
  "/upload-image",
  authenticate,
  requireAdmin,
  eventImageUpload.single("image"),
  (req, res, next) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Event image is required",
      });
    }
    return res.status(201).json({
      success: true,
      imageUrl: `/uploads/events/${req.file.filename}`,
      imageAlt: req.file.originalname,
      imageSource: "admin-upload",
    });
  }
);
router.post("/image-search", authenticate, requireAdmin, searchImage);
router.get("/:id", getById);
router.post("/", authenticate, requireAdmin, create);
router.put("/:id", authenticate, requireAdmin, update);
router.delete("/:id", authenticate, requireAdmin, remove);
router.post("/:id/add-seats", authenticate, requireAdmin, addSeats);

export default router;
