export function normalizeDisplayName(value) {
  if (typeof value !== "string") return "";
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) =>
      word
        .split("-")
        .map((part) => part ? `${part.charAt(0).toUpperCase()}${part.slice(1)}` : "")
        .join("-")
    )
    .join(" ");
}
