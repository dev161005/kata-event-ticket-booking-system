import { JwtConfigurationError } from "../utils/auth-token.js";
import {
  validateLoginInput,
  validateRegistrationInput,
} from "../validators/auth.validator.js";
import {
  loginUser,
  registerUser,
  toSafeUser,
} from "../services/auth.service.js";

function respondInternalError(response, logMessage) {
  console.error(logMessage);
  return response.status(500).json({
    success: false,
    message: "Internal server error",
  });
}

export async function register(req, res) {
  const validation = validateRegistrationInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  try {
    const result = await registerUser(validation.value);
    if (result.duplicate) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      user: toSafeUser(result.user),
      token: result.token,
    });
  } catch (error) {
    if (error instanceof JwtConfigurationError) {
      console.error("JWT authentication configuration is invalid");
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured",
      });
    }
    return respondInternalError(res, "User registration failed");
  }
}

export async function login(req, res) {
  const validation = validateLoginInput(req.body);
  if (validation.error) {
    return res.status(400).json({
      success: false,
      message: validation.error,
    });
  }

  try {
    const result = await loginUser(validation.value);
    if (!result) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      token: result.token,
      user: toSafeUser(result.user),
    });
  } catch (error) {
    if (error instanceof JwtConfigurationError) {
      console.error("JWT authentication configuration is invalid");
      return res.status(500).json({
        success: false,
        message: "Authentication is not configured",
      });
    }
    return respondInternalError(res, "User login failed");
  }
}

export function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: toSafeUser(req.user),
  });
}
