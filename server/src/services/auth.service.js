import User from "../models/user.model.js";
import {
  assertJwtConfiguration,
  generateAuthToken,
} from "../utils/auth-token.js";
import { hashPassword, verifyPassword } from "../utils/password.js";
import { normalizeDisplayName } from "../utils/name-normalization.js";

export async function registerUser({ name, email, password }) {
  assertJwtConfiguration();
  if (await User.exists({ email })) {
    return { duplicate: true };
  }

  try {
    const user = await User.create({
      name: normalizeDisplayName(name),
      email,
      password: await hashPassword(password),
      role: "user",
    });

    return { user, token: generateAuthToken(user) };
  } catch (error) {
    if (error?.code === 11000) {
      return { duplicate: true };
    }
    throw error;
  }
}

export async function loginUser({ email, password }) {
  assertJwtConfiguration();
  const user = await User.findOne({ email }).select("+password");

  if (!user || !(await verifyPassword(password, user.password))) {
    return null;
  }

  return {
    token: generateAuthToken(user),
    user,
  };
}

export function toSafeUser(user) {
  return {
    id: user._id.toString(),
    name: normalizeDisplayName(user.name),
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}
