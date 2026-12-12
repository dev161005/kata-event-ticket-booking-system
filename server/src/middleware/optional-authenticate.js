import mongoose from "mongoose";
import User from "../models/user.model.js";
import { verifyAuthToken } from "../utils/auth-token.js";

export async function optionalAuthenticate(req, _res, next) {
  const match = req.get("authorization")?.match(/^Bearer\s+(\S+)$/i);
  if (!match) return next();

  try {
    const payload = verifyAuthToken(match[1]);
    if (
      payload &&
      typeof payload.sub === "string" &&
      mongoose.isValidObjectId(payload.sub)
    ) {
      req.user = await User.findById(payload.sub);
    }
  } catch {
    req.user = undefined;
  }
  return next();
}
