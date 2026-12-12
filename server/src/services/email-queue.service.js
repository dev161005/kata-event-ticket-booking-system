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
  if (!env.emailEnabled) {
    console.warn("[Email] SMTP delivery is disabled");
    return { processed: 0, sent: 0, failed: 0 };
  }
  const transport = createEmailTransport();
  if (!transport) {
    console.error("[Email] SMTP configuration is incomplete");
    return { processed: 0, sent: 0, failed: 0 };
  }
  if (typeof transport.verify === "function") {
    try {
      await transport.verify();
      console.info("[Email] SMTP connection and authentication succeeded");
    } catch (error) {
      const safeMessage = error instanceof Error ? error.message : "SMTP authentication failed";
      console.error(`[Email] SMTP connection or authentication failed: ${safeMessage}`);
    }
  }

  const pending = await EmailLog.find({
    status: "PENDING",
    attempts: { $lt: env.emailRetryLimit },
  }).sort({ createdAt: 1 }).limit(50);
  let sent = 0;
  let failed = 0;
  console.info(`[Email] Queue processing - pending ${pending.length}`);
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
      console.info(
        `[Email] SMTP accepted recipient ${log.recipient}, booking ${log.idempotencyKey}; status SENT`
      );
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
      const safeMessage = error instanceof Error ? error.message : "SMTP delivery failed";
      console.error(
        `[Email] Delivery ${status} - recipient ${log.recipient}, booking ${log.idempotencyKey}, attempt ${attempts}/${env.emailRetryLimit}: ${safeMessage}`
      );
    }
  }
  return { processed: pending.length, sent, failed };
}
