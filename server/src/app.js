import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import eventRoutes from "./routes/event.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import path from "node:path";
import { webhook } from "./controllers/payment.controller.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { securityHeaders } from "./middleware/security-headers.js";

const app = express();

app.disable("x-powered-by");
app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const allowedOrigins = env.clientUrl
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
      callback(null, allowedOrigins.includes(origin));
    },
  })
);
app.post(
  "/api/payments/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  webhook
);
app.use(express.json());
app.use(
  "/uploads/events",
  express.static(path.resolve(process.cwd(), "uploads", "events"), {
    fallthrough: false,
  })
);
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "EventBook API is running",
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/bookings", bookingRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin", adminRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
