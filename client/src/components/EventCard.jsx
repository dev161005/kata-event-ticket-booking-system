import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate, formatPrice } from "../utils/format.js";

export default function EventCard({ event }) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
      <div className="flex h-40 items-end bg-gradient-to-br from-blue-100 via-slate-100 to-indigo-200 p-5">
        <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-brand-800">
          {event.category}
        </span>
      </div>
      <div className="p-5">
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <CalendarDays aria-hidden="true" size={15} />
          {formatDate(event.eventDate)}
        </p>
        <h3 className="mt-3 text-lg font-bold text-slate-950">
          <Link className="rounded-sm focus-visible:outline-2 focus-visible:outline-brand-700" to={`/events/${event.id}`}>
            {event.name}
          </Link>
        </h3>
        <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
          <MapPin aria-hidden="true" size={15} />
          {event.venue}
        </p>
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <span className="font-bold text-slate-950">{formatPrice(event.price)}</span>
          <Link
            aria-label={`View ${event.name}`}
            className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-800"
            to={`/events/${event.id}`}
          >
            Details <ArrowUpRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
