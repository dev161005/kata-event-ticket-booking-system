import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import authRoutes from "./routes/auth.routes.js";
import bookingRoutes from "./routes/booking.routes.js";
import ticketRoutes from "./routes/ticket.routes.js";
import eventRoutes from "./routes/event.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import contactRoutes from "./routes/contact.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import { webhook } from "./controllers/payment.controller.js";
import { errorHandler } from "./middleware/error-handler.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { securityHeaders } from "./middleware/security-headers.js";
import { requireDatabase } from "./middleware/require-database.js";

const defaultAllowedOrigins = [
  "http://localhost:5173",
  "https://kata-event-ticket-booking-system-rl.vercel.app",
];

const app = express();

app.disable("x-powered-by");
app.use(securityHeaders);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      const allowedOrigins = new Set([
        ...defaultAllowedOrigins,
        ...env.clientUrl
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
      ]);
      if (allowedOrigins.has(origin)) return callback(null, true);
      const error = new Error("Origin not allowed by CORS");
      error.status = 403;
      return callback(error);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
    optionsSuccessStatus: 204,
  })
);
app.post(
  "/api/payments/webhook",
  requireDatabase,
  express.raw({ type: "application/json", limit: "1mb" }),
  webhook
);
app.use(express.json());
app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    message: "EventBook API is running",
  });
});

app.use("/api/auth", requireDatabase, authRoutes);
app.use("/api/events", requireDatabase, eventRoutes);
app.use("/api/bookings", requireDatabase, bookingRoutes);
app.use("/api/tickets", requireDatabase, ticketRoutes);
app.use("/api/payments", requireDatabase, paymentRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin", requireDatabase, adminRoutes);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
