const attempts = new Map();
const windowMs = 60 * 1000;
const maxAttempts = 30;

export function ticketCheckInRateLimit(req, res, next) {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.expiresAt <= now) attempts.delete(key);
  }

  const key = req.ip;
  const current = attempts.get(key);
  const entry = current && current.expiresAt > now
    ? current
    : { count: 0, expiresAt: now + windowMs };
  entry.count += 1;
  attempts.set(key, entry);
  res.set("X-RateLimit-Limit", String(maxAttempts));
  res.set("X-RateLimit-Remaining", String(Math.max(0, maxAttempts - entry.count)));
  if (entry.count > maxAttempts) {
    res.set("Retry-After", String(Math.max(1, Math.ceil((entry.expiresAt - now) / 1000))));
    return res.status(429).json({
      success: false,
      message: "Too many ticket check-in attempts. Please try again later.",
    });
  }
  return next();
}
