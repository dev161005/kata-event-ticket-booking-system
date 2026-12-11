import { env } from "../config/env.js";

export function errorHandler(error, _request, response, _next) {
  const status =
    Number.isInteger(error.status) && error.status >= 400 && error.status <= 599
      ? error.status
      : 500;
  const message =
    status === 500 && env.nodeEnv === "production"
      ? "Internal server error"
      : error.message || "Internal server error";

  response.status(status).json({
    success: false,
    message,
  });
}
