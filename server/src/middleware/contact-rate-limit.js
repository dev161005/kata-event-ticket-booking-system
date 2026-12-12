import { env } from "../config/env.js";

const contactRequests = new Map();

export function resetContactRateLimits() {
  contactRequests.clear();
}

export function contactRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket?.remoteAddress || "unknown";
  const windowMs = parsePositiveInteger(
    process.env.CONTACT_RATE_LIMIT_WINDOW_MS,
    15 * 60 * 1000
  );
  const limit = parsePositiveInteger(
    process.env.CONTACT_RATE_LIMIT_MAX,
    10
  );
  const current = contactRequests.get(key);
  const entries = current?.filter((timestamp) => now - timestamp < windowMs) || [];

  if (entries.length >= limit) {
    return res.status(429).json({
      success: false,
      message: "Too many contact requests. Please try again later.",
    });
  }

  entries.push(now);
  contactRequests.set(key, entries);
  return next();
}

function parsePositiveInteger(value, fallback) {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}
