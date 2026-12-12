import { env } from "../config/env.js";

const loginAttempts = new Map();
const registrationAttempts = new Map();

function createRateLimiter({
  attempts,
  getWindowMs,
  getMax,
  message,
  prefix,
}) {
  return (request, response, next) => {
    const windowMs = getWindowMs();
    const max = getMax();
    const now = Date.now();
    const key = `${prefix}:${request.ip}`;
    const current = attempts.get(key);
    const entry =
      current && current.expiresAt > now
        ? current
        : { count: 0, expiresAt: now + windowMs };

    entry.count += 1;
    attempts.set(key, entry);

    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((entry.expiresAt - now) / 1000)
    );
    response.set("X-RateLimit-Limit", String(max));
    response.set("X-RateLimit-Remaining", String(remaining));
    response.set("X-RateLimit-Reset", String(entry.expiresAt));

    if (entry.count > max) {
      response.set("Retry-After", String(retryAfterSeconds));
      return response.status(429).json({
        success: false,
        message,
      });
    }

    return next();
  };
}

export const loginRateLimit = createRateLimiter({
  attempts: loginAttempts,
  getWindowMs: () => env.loginRateLimitWindowMs,
  getMax: () => env.loginRateLimitMax,
  message: "Too many login attempts. Please try again later.",
  prefix: "login",
});

export const registrationRateLimit = createRateLimiter({
  attempts: registrationAttempts,
  getWindowMs: () => env.registrationRateLimitWindowMs,
  getMax: () => env.registrationRateLimitMax,
  message: "Too many registration attempts. Please try again later.",
  prefix: "registration",
});

export function resetAuthRateLimits() {
  loginAttempts.clear();
  registrationAttempts.clear();
}
