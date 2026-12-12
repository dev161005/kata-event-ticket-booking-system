import EventCard from "./EventCard.jsx";

export default function EventGrid({
  events,
  columns = 3,
  compact = false,
  startIndex = 0,
  ariaLabel,
  past = false,
}) {
  const columnLayout = columns === 4
    ? "sm:grid-cols-2 lg:grid-cols-4"
    : "sm:grid-cols-2 lg:grid-cols-3";

  return (
    <div
      aria-label={ariaLabel}
      className={`grid gap-5 ${columnLayout}`}
      role={ariaLabel ? "region" : undefined}
    >
      {events.map((event, index) => (
        <EventCard compact={compact} event={event} imageIndex={startIndex + index} key={event.id} past={past} />
      ))}
    </div>
  );
}
