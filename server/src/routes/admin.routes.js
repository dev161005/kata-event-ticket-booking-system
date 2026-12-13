import { Router } from "express";
import {
  dashboardStats,
  getUser,
  listBookings,
  listUsers,
} from "../controllers/admin.controller.js";
import { list as listTickets } from "../controllers/admin-ticket.controller.js";
import { checkIn } from "../controllers/ticket.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { requireAdmin } from "../middleware/require-admin.js";
import { ticketCheckInRateLimit } from "../middleware/ticket-check-in-rate-limit.js";

const router = Router();

router.use(authenticate, requireAdmin);
router.get("/dashboard/stats", dashboardStats);
router.get("/bookings", listBookings);
router.get("/users", listUsers);
router.get("/users/:id", getUser);
router.get("/tickets", listTickets);
router.post("/tickets/check-in", ticketCheckInRateLimit, checkIn);

export default router;
