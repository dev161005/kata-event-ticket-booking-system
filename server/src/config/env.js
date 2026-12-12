import "dotenv/config";

export const env = {
  get port() {
    return process.env.PORT || 5000;
  },
  get clientUrl() {
    return process.env.CLIENT_URL || "http://localhost:5173";
  },
  get nodeEnv() {
    return process.env.NODE_ENV || "development";
  },
  mongoUri: process.env.MONGODB_URI,
  get jwtSecret() {
    return process.env.JWT_SECRET;
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN || "1h";
  },
  get loginRateLimitMax() {
    return parsePositiveInteger(process.env.AUTH_LOGIN_RATE_LIMIT_MAX, 5);
  },
  get loginRateLimitWindowMs() {
    return parsePositiveInteger(
      process.env.AUTH_LOGIN_RATE_LIMIT_WINDOW_MS,
      15 * 60 * 1000
    );
  },
  get registrationRateLimitMax() {
    return parsePositiveInteger(
      process.env.AUTH_REGISTRATION_RATE_LIMIT_MAX,
      5
    );
  },
  get registrationRateLimitWindowMs() {
    return parsePositiveInteger(
      process.env.AUTH_REGISTRATION_RATE_LIMIT_WINDOW_MS,
      60 * 60 * 1000
    );
  },
};

function parsePositiveInteger(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function validateEnvironment() {
  if (!process.env.MONGODB_URI?.trim()) {
    throw new Error("MONGODB_URI is required");
  }
  if (!process.env.JWT_SECRET?.trim()) {
    throw new Error("JWT_SECRET is required");
  }
  if (Buffer.byteLength(process.env.JWT_SECRET, "utf8") < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes");
  }

  const port = Number(env.port);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  const origins = env.clientUrl
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (!origins.length) {
    throw new Error("CLIENT_URL is required");
  }
  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error();
      }
    } catch {
      throw new Error("CLIENT_URL must contain valid HTTP or HTTPS origins");
    }
  }
}
