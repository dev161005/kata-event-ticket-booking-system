import app from "./app.js";
import { connectToDatabase } from "./config/database.js";
import { env, validateEnvironment } from "./config/env.js";
import { expirePendingReservations } from "./services/payment.service.js";
import { processPendingEmails } from "./services/email-queue.service.js";
import { sendDueBookingReminders } from "./services/email-notification.service.js";
import mongoose from "mongoose";
import EmailLog from "./models/email-log.model.js";

try {
  validateEnvironment();
  try {
    await connectToDatabase();
    await EmailLog.init();
  } catch (error) {
    console.error(
      `Database initialization failed; database-dependent requests may return 503: ${error.message}`
    );
  }
  let expiryTimer;
  let emailQueueTimer;
  let reminderTimer;
  const server = app.listen(env.port, () => {
    console.log(`EventBook API listening on port ${env.port}`);
    expiryTimer = setInterval(() => {
      expirePendingReservations().catch(() => {
        console.error("Razorpay payment reservation expiry failed");
      });
    }, 60 * 1000);
    expiryTimer.unref();
    emailQueueTimer = setInterval(() => {
      processPendingEmails().catch(() => {
        console.error("Email queue processing failed");
      });
    }, 30 * 1000);
    emailQueueTimer.unref();
    processPendingEmails().catch(() => {
      console.error("Email queue processing failed");
    });
    const runReminders = () => {
      sendDueBookingReminders().catch(() => {
        console.error("Booking reminder processing failed");
      });
    };
    runReminders();
    reminderTimer = setInterval(runReminders, 60 * 1000);
    reminderTimer.unref();
  });

  const shutdown = (signal) => {
    if (expiryTimer) clearInterval(expiryTimer);
    if (emailQueueTimer) clearInterval(emailQueueTimer);
    if (reminderTimer) clearInterval(reminderTimer);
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
