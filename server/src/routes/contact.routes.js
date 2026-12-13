import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/require-admin.js";
import { optionalAuthenticate } from "../middleware/optional-authenticate.js";
import { contactRateLimit } from "../middleware/contact-rate-limit.js";
import { requireDatabase } from "../middleware/require-database.js";
import {
  getAdmin,
  listAdmin,
  submit,
  updateStatus,
  getPublicConfig,
} from "../controllers/contact.controller.js";

const router = Router();

router.get("/config", getPublicConfig);
router.post("/", requireDatabase, optionalAuthenticate, contactRateLimit, submit);
router.get("/admin", requireDatabase, authenticate, requireAdmin, listAdmin);
router.get("/admin/:id", requireDatabase, authenticate, requireAdmin, getAdmin);
router.patch(
  "/admin/:id/status",
  requireDatabase,
  authenticate,
  requireAdmin,
  updateStatus
);

export default router;
