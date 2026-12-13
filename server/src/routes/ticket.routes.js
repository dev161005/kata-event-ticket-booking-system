import { Router } from "express";
import {
  downloadMine,
  listMine,
} from "../controllers/ticket.controller.js";
import { authenticate } from "../middleware/authenticate.js";

const router = Router();

router.use(authenticate);
router.get("/bookings/:bookingId", listMine);
router.get("/:ticketId/pdf", downloadMine);

export default router;
