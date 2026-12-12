export function formatPrice(paise) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

export function formatDate(date, options = {}) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    ...options,
  }).format(new Date(date));
}

export function getEventStatus(event, now = new Date()) {
  if (!event) return "upcoming";
  if (event.isArchived) return "archived";
  const start = new Date(event.eventDate).getTime();
  const end = event.endDate ? new Date(event.endDate).getTime() : null;
  const current = now.getTime();
  if (end !== null && end <= current) return "past";
  if (start <= current) return end === null || end > current ? "ongoing" : "past";
  return "upcoming";
}
