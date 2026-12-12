import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate, formatPrice } from "../utils/format.js";
import EventImage from "./EventImage.jsx";

export default function EventCard({ event, imageIndex = 0, compact = false, past = false }) {
  return (
    <article
      className={`group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-950/10 ${
        compact ? "flex h-full flex-col" : ""
      }`}
    >
      <Link
        aria-label={`View ${event.name}`}
        className={`relative block overflow-hidden bg-violet-100 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-violet-600 ${
          compact ? "aspect-[1.65]" : "h-48 sm:h-52"
        }`}
        to={`/events/${event.id}`}
      >
        <EventImage aspectClassName={compact ? "aspect-[1.65]" : "h-48 sm:h-52"} className="size-full [&>img]:transition [&>img]:duration-500 group-hover:[&>img]:scale-105" event={event} />
        {!compact && (
          <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold text-violet-800 shadow-sm backdrop-blur">
            {event.category}
          </span>
        )}
        {compact && <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-slate-950/30 to-transparent" />}
      </Link>

      <div className={`flex flex-1 flex-col ${compact ? "p-4 sm:p-5" : "p-5"}`}>
        {!compact && (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <CalendarDays aria-hidden="true" className="shrink-0 text-violet-600" size={16} />
            {formatDate(event.eventDate)}
          </p>
        )}
        <h3 className={`${compact ? "text-base sm:text-lg" : "mt-3 text-lg"} font-bold leading-snug text-slate-950`}>
          <Link className="rounded-sm transition hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-700" to={`/events/${event.id}`}>
            {event.name}
          </Link>
        </h3>
        {compact ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
            <CalendarDays aria-hidden="true" className="shrink-0 text-violet-600" size={15} />
            {formatDate(event.eventDate)}
          </p>
        ) : (
          <>
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
              <MapPin aria-hidden="true" className="shrink-0 text-violet-500" size={15} />
              <span className="truncate">{event.venue}</span>
            </p>
            <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <span className="font-bold text-violet-700">{formatPrice(event.price)}</span>
              {past ? (
                <span className="rounded-lg bg-slate-100 px-3.5 py-2 text-sm font-semibold text-slate-500">Event ended</span>
              ) : (
                <Link
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 text-sm font-semibold text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
                  to={`/events/${event.id}`}
                >
                  Book Now <ArrowUpRight aria-hidden="true" size={15} />
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}
