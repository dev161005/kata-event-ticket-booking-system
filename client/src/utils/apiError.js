export function getApiErrorMessage(error, fallback = "The request could not be completed.") {
  const status = error?.response?.status;
  const message = error?.response?.data?.message;
  if (typeof message === "string" && status !== 500) return message;
  if (status >= 500) return "The server could not complete the request. Please try again.";
  if (!error?.response) return "Unable to connect to EventBook. Check your connection and try again.";
  return fallback;
}
