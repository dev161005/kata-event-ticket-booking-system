import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export class JwtConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = "JwtConfigurationError";
    this.code = "JWT_CONFIGURATION_ERROR";
  }
}

function getJwtSecret() {
  const secret = env.jwtSecret;

  if (typeof secret !== "string" || secret.trim() === "") {
    throw new JwtConfigurationError("JWT_SECRET is required");
  }
  if (Buffer.byteLength(secret, "utf8") < 32) {
    throw new JwtConfigurationError("JWT_SECRET must be at least 32 bytes");
  }

  return secret;
}

export function assertJwtConfiguration() {
  getJwtSecret();
}

export function generateAuthToken(user) {
  return jwt.sign(
    { role: user.role },
    getJwtSecret(),
    {
      subject: user._id.toString(),
      expiresIn: env.jwtExpiresIn,
    }
  );
}

export function verifyAuthToken(token) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] });
}
