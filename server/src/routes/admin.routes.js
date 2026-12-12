import { Router } from "express";
import {
  dashboardStats,
  getUser,
  listBookings,
  listUsers,
} from "../controllers/admin.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/require-admin.js";

const router = Router();

router.use(authenticate, requireAdmin);
router.get("/dashboard/stats", dashboardStats);
router.get("/bookings", listBookings);
router.get("/users", listUsers);
router.get("/users/:id", getUser);

export default router;
