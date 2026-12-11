import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getEvent } from "../services/eventService.js";
import { createBooking } from "../services/bookingService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";

export default function EventDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [tickets, setTickets] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setEvent(null);
    setLoading(true);
    setError("");
    getEvent(id, { signal: controller.signal })
      .then(setEvent)
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load this event."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  const bookTickets = async () => {
    if (!Number.isSafeInteger(tickets) || tickets < 1 || tickets > event.availableSeats) {
      setError("Choose a valid ticket quantity that is currently available.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const booking = await createBooking(event.id, tickets);
      navigate(`/bookings/${booking.id}`);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to create your booking."));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">Loading event…</p>;
  }
  if (error && !event) {
    return <section className="mx-auto max-w-3xl px-5 py-16"><p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p></section>;
  }
  if (!event) {
    return <section className="mx-auto max-w-3xl px-5 py-16"><h1 className="text-2xl font-bold text-slate-950">Event not found</h1></section>;
  }

  return (
    <article className="mx-auto max-w-7xl px-5 py-10 sm:px-8 lg:px-10">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div aria-hidden="true" className="flex min-h-56 items-end bg-gradient-to-br from-blue-100 via-slate-100 to-indigo-200 p-6 sm:min-h-80 sm:p-10">
          <span className="rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-800">{event.category}</span>
        </div>
        <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-[1fr_21rem]">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">{event.name}</h1>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2"><CalendarDays aria-hidden="true" size={17} />{formatDate(event.eventDate)}</span>
              <span className="inline-flex items-center gap-2"><MapPin aria-hidden="true" size={17} />{event.venue}</span>
            </div>
            <h2 className="mt-9 text-lg font-bold text-slate-900">About this event</h2>
            <p className="mt-3 max-w-3xl leading-7 text-slate-600">{event.description}</p>
            <p className="mt-5 text-sm text-slate-600">{event.availableSeats} seats available</p>
          </div>
          <aside className="h-fit rounded-2xl border border-slate-200 bg-slate-50 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-500">Tickets from</p>
                <p className="mt-1 text-2xl font-bold text-slate-950">{formatPrice(event.price)}</p>
              </div>
              <Ticket aria-hidden="true" className="text-brand-700" size={24} />
            </div>
            <label className="mb-1.5 mt-6 block text-sm font-semibold text-slate-700" htmlFor="ticket-quantity">Ticket quantity</label>
            <input
              className="form-control"
              id="ticket-quantity"
              max={event.availableSeats}
              min="1"
              onChange={(input) => setTickets(Number(input.target.value))}
              type="number"
              value={tickets}
            />
            <p className="mt-3 flex justify-between text-sm text-slate-600"><span>Total</span><strong className="text-slate-900">{formatPrice(event.price * tickets)}</strong></p>
            {user ? (
              <button className="mt-4 min-h-11 w-full rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={submitting} onClick={bookTickets} type="button">
                {submitting ? "Booking…" : "Book tickets"}
              </button>
            ) : (
              <Link className="mt-4 flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800" state={{ from: location }} to="/login">Sign in to continue</Link>
            )}
            {error && <p aria-live="polite" role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
          </aside>
        </div>
      </div>
    </article>
  );
}
