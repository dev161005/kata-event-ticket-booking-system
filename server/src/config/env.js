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
  get paymentReservationExpiryMs() {
    return parsePositiveInteger(
      process.env.PAYMENT_RESERVATION_EXPIRY_MS,
      15 * 60 * 1000
    );
  },
  get paymentProvider() {
    return process.env.PAYMENT_PROVIDER || "razorpay";
  },
  get paymentMode() {
    return process.env.PAYMENT_MODE || "test";
  },
  get razorpayKeyId() {
    return process.env.RAZORPAY_KEY_ID;
  },
  get razorpayKeySecret() {
    return process.env.RAZORPAY_KEY_SECRET;
  },
  get razorpayWebhookSecret() {
    return process.env.RAZORPAY_WEBHOOK_SECRET;
  },
  get viteRazorpayKeyId() {
    return process.env.VITE_RAZORPAY_KEY_ID;
  },
  get emailEnabled() {
    return String(process.env.EMAIL_ENABLED || "false").toLowerCase() === "true";
  },
  get emailHost() {
    return process.env.EMAIL_HOST || "";
  },
  get emailPort() {
    return parsePositiveInteger(process.env.EMAIL_PORT, 587);
  },
  get emailSecure() {
    return String(process.env.EMAIL_SECURE || "false").toLowerCase() === "true";
  },
  get emailUser() {
    return process.env.EMAIL_USER || "";
  },
  get emailPassword() {
    return process.env.EMAIL_PASSWORD || "";
  },
  get emailFrom() {
    return process.env.EMAIL_FROM || "EventBook <devchaniyara05@gmail.com>";
  },
  get emailRetryLimit() {
    return parsePositiveInteger(process.env.EMAIL_RETRY_LIMIT, 3);
  },
  get adminNotificationEmails() {
    return (process.env.ADMIN_NOTIFICATION_EMAILS || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  },
  get supportEmails() {
    return (process.env.SUPPORT_EMAILS || "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  },
  get supportHours() {
    return process.env.SUPPORT_HOURS?.trim() || "";
  },
  get businessLocation() {
    return process.env.BUSINESS_LOCATION?.trim() || "";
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

  if (env.paymentProvider !== "razorpay") {
    throw new Error("PAYMENT_PROVIDER must be razorpay");
  }
  if (env.paymentMode !== "test") {
    throw new Error("PAYMENT_MODE must be test");
  }
  if (!env.razorpayKeyId?.trim()) {
    throw new Error("RAZORPAY_KEY_ID is required for Razorpay test mode");
  }
  if (!env.razorpayKeySecret?.trim()) {
    throw new Error("RAZORPAY_KEY_SECRET is required for Razorpay test mode");
  }
  if (!env.razorpayWebhookSecret?.trim()) {
    throw new Error("RAZORPAY_WEBHOOK_SECRET is required for webhook verification");
  }
  if (!env.razorpayKeyId.startsWith("rzp_test_")) {
    throw new Error("Live Razorpay credentials are not allowed; use rzp_test_ Key ID");
  }
}
