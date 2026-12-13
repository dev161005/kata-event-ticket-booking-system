import { Link } from "react-router-dom";
import StatusBadge from "./StatusBadge.jsx";
import { formatDate, formatPrice } from "../utils/format.js";

export default function BookingCard({ booking, onCancel }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-slate-950">{booking.eventName || "Event details unavailable"}</h2>
            <StatusBadge status={booking.status} />
          </div>
          <p className="mt-2 text-sm text-slate-600">{booking.eventDate ? formatDate(booking.eventDate) : "Event date unavailable"}</p>
          <p className="mt-1 text-sm text-slate-600">{booking.venue || "Venue unavailable"} · {booking.tickets} tickets · {formatPrice(booking.pricePerTicket)} each</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">Total {formatPrice(booking.totalPrice)}</p>
          <p className="mt-1 text-xs text-slate-500">Booked {formatDate(booking.bookingDate)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link aria-label={`View details for ${booking.eventName || "booking"}`} className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50" to={`/bookings/${booking.id}`}>View details</Link>
          {["confirmed", "cancelled"].includes(booking.status) && (
            <Link aria-label={`View tickets for ${booking.eventName || "booking"}`} className="inline-flex min-h-10 items-center rounded-xl border border-violet-200 px-4 text-sm font-semibold text-violet-700 hover:bg-violet-50" to={`/my-tickets/${booking.id}`}>View tickets</Link>
          )}
          {booking.status === "confirmed" && booking.eventDate && new Date(booking.eventDate) > new Date() && (
            <button className="inline-flex min-h-10 items-center rounded-xl border border-rose-200 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-50" onClick={() => onCancel(booking.id)} type="button">Cancel booking</button>
          )}
        </div>
      </div>
    </article>
  );
}
