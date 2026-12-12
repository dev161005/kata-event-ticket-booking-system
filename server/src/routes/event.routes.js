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

const router = Router();

router.get("/", list);
router.post("/image-search", authenticate, requireAdmin, searchImage);
router.get("/:id", getById);
router.post("/", authenticate, requireAdmin, create);
router.put("/:id", authenticate, requireAdmin, update);
router.delete("/:id", authenticate, requireAdmin, remove);
router.post("/:id/add-seats", authenticate, requireAdmin, addSeats);

export default router;
