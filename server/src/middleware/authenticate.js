import mongoose from "mongoose";
import User from "../models/user.model.js";
import {
  JwtConfigurationError,
  verifyAuthToken,
} from "../utils/auth-token.js";

function respondUnauthorized(response) {
  return response.status(401).json({
    success: false,
    message: "Authentication required",
  });
}

export async function authenticate(req, res, next) {
  const match = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!match) {
    return respondUnauthorized(res);
  }

  let payload;
  try {
    payload = verifyAuthToken(match[1]);
  } catch (error) {
    if (error instanceof JwtConfigurationError) {
      console.error("JWT authentication configuration is invalid");
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured",
      });
    }
    return respondUnauthorized(res);
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    typeof payload.sub !== "string" ||
    !mongoose.isValidObjectId(payload.sub)
  ) {
    return respondUnauthorized(res);
  }

  try {
    const user = await User.findById(payload.sub);
    if (!user) {
      return respondUnauthorized(res);
    }

    req.user = user;
    return next();
  } catch {
    console.error("Authenticated user lookup failed");
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
}
