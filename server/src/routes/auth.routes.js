import { Router } from "express";
import {
  getCurrentUser,
  login,
  register,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import {
  loginRateLimit,
  registrationRateLimit,
} from "../middleware/auth-rate-limit.js";

const router = Router();

router.post("/register", registrationRateLimit, register);
router.post("/login", loginRateLimit, login);
router.get("/me", authenticate, getCurrentUser);

export default router;
