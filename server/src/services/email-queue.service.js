import { env } from "../config/env.js";
import EmailLog from "../models/email-log.model.js";
import { createEmailTransport } from "./email.service.js";

export async function enqueueEmail({
  idempotencyKey,
  recipient,
  subject,
  text,
  html,
}) {
  if (!idempotencyKey || !recipient || !subject || !text || !html) {
    throw new Error("Email notification fields are required");
  }
  try {
    const log = await EmailLog.create({
      idempotencyKey,
      recipient,
      subject,
      text,
      html,
      status: "PENDING",
    });
    return { created: true, log };
  } catch (error) {
    if (error?.code === 11000) {
      return { created: false, log: await EmailLog.findOne({ idempotencyKey }) };
    }
    throw error;
  }
}

export async function processPendingEmails() {
  if (!env.emailEnabled) return { processed: 0, sent: 0, failed: 0 };
  const transport = createEmailTransport();
  if (!transport) return { processed: 0, sent: 0, failed: 0 };

  const pending = await EmailLog.find({
    status: "PENDING",
    attempts: { $lt: env.emailRetryLimit },
  }).sort({ createdAt: 1 }).limit(50);
  let sent = 0;
  let failed = 0;
  for (const log of pending) {
    try {
      const result = await transport.sendMail({
        from: env.emailFrom,
        to: log.recipient,
        subject: log.subject,
        text: log.text,
        html: log.html,
      });
      if (!result?.accepted?.includes(log.recipient)) {
        throw new Error("SMTP provider did not accept the recipient");
      }
      await EmailLog.updateOne(
        { _id: log._id, status: "PENDING" },
        { $set: { status: "SENT", sentAt: new Date(), lastError: undefined } }
      );
      sent += 1;
    } catch (error) {
      const attempts = log.attempts + 1;
      const status = attempts >= env.emailRetryLimit ? "FAILED" : "PENDING";
      await EmailLog.updateOne(
        { _id: log._id, status: "PENDING" },
        {
          $set: {
            status,
            attempts,
            lastError: error instanceof Error ? error.message : "SMTP delivery failed",
          },
        }
      );
      failed += status === "FAILED" ? 1 : 0;
      console.error(`Email delivery failed for ${log.idempotencyKey}`);
    }
  }
  return { processed: pending.length, sent, failed };
}
