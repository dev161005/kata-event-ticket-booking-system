import { env } from "../config/env.js";

export function errorHandler(error, _request, response, _next) {
  if (error?.name === "MulterError") {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Event image must be 4 MB or smaller"
        : error.message || "Invalid event image upload";
    return response.status(400).json({ success: false, message });
  }
  if (
    error instanceof SyntaxError &&
    error.status === 400 &&
    Object.prototype.hasOwnProperty.call(error, "body")
  ) {
    return response.status(400).json({
      success: false,
      message: "Malformed JSON request body",
    });
  }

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
