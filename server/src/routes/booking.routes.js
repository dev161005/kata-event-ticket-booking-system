import { Router } from "express";
import {
  cancel,
  create,
  getById,
  listMy,
  getAllowance,
} from "../controllers/booking.controller.js";
import { authenticate } from "../middleware/authenticate.js";

const router = Router();

router.get("/my", authenticate, listMy);
router.get("/allowance/:eventId", authenticate, getAllowance);
router.post("/", authenticate, create);
router.patch("/:id/cancel", authenticate, cancel);
router.get("/:id", authenticate, getById);

export default router;
