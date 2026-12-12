import { Router } from "express";
import {
  checkout,
  getById,
  listMy,
  verify,
  verifyByOrder,
} from "../controllers/payment.controller.js";
import { authenticate } from "../middleware/authenticate.js";

const router = Router();

router.post("/checkout", authenticate, checkout);
router.get("/my", authenticate, listMy);
router.post("/verify", authenticate, verifyByOrder);
router.post("/:id/verify", authenticate, verify);
router.get("/:id", authenticate, getById);

export default router;
