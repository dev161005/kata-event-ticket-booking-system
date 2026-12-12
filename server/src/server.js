import app from "./app.js";
import { connectToDatabase } from "./config/database.js";
import { env, validateEnvironment } from "./config/env.js";
import { expirePendingReservations } from "./services/payment.service.js";
import mongoose from "mongoose";

try {
  validateEnvironment();
  await connectToDatabase();
  let expiryTimer;
  const server = app.listen(env.port, () => {
    console.log(`EventBook API listening on port ${env.port}`);
    expiryTimer = setInterval(() => {
      expirePendingReservations().catch(() => {
        console.error("Razorpay payment reservation expiry failed");
      });
    }, 60 * 1000);
    expiryTimer.unref();
  });

  const shutdown = (signal) => {
    if (expiryTimer) clearInterval(expiryTimer);
    server.close(async () => {
      await mongoose.disconnect();
      console.log(`EventBook API stopped after ${signal}`);
      process.exitCode = 0;
    });
  };
  process.once("SIGTERM", () => shutdown("SIGTERM"));
  process.once("SIGINT", () => shutdown("SIGINT"));
} catch (error) {
  console.error(`Server startup failed: ${error.message}`);
  process.exitCode = 1;
}
