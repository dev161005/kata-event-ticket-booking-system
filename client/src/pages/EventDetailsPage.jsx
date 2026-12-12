import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getEvent } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice, getEventStatus } from "../utils/format.js";
import EventImage from "../components/EventImage.jsx";
import { getTicketAllowance } from "../services/bookingService.js";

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
  const [remainingTickets, setRemainingTickets] = useState(10);
  const bookingUnavailable =
    event?.isArchived ||
    event?.availableSeats === 0 ||
    ["past", "ongoing"].includes(getEventStatus(event));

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

  useEffect(() => {
    if (!user || !event?.id) return;
    getTicketAllowance(event.id)
      .then((allowance) => setRemainingTickets(allowance.remainingTickets))
      .catch(() => setRemainingTickets(10));
  }, [user, event?.id]);

  const bookTickets = async () => {
    const maximum = Math.min(event.availableSeats, remainingTickets);
    if (!Number.isSafeInteger(tickets) || tickets < 1 || tickets > maximum) {
      setError(
        remainingTickets < 10
          ? `You can book ${remainingTickets} remaining ticket${remainingTickets === 1 ? "" : "s"} for this event.`
          : "Choose a valid ticket quantity that is currently available."
      );
      return;
    }
    navigate(`/checkout/${event.id}?tickets=${tickets}`);
  };

  if (loading) {
    return <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">Loading event…</p>;
  }
  if (error && !event) {
    return <section className="page-container page-container--narrow py-12"><p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p></section>;
  }
  if (!event) {
    return <section className="page-container page-container--narrow py-12"><h1 className="text-2xl font-bold text-slate-950">Event not found</h1></section>;
  }

  return (
    <article className="page-container py-8 sm:py-10">
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="relative min-h-56 sm:min-h-80">
          <EventImage aspectClassName="absolute inset-0 size-full" event={event} loading="eager" />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent" />
          <span className="absolute bottom-6 left-6 rounded-full bg-white px-4 py-2 text-sm font-bold text-brand-800 sm:bottom-10 sm:left-10">{event.category}</span>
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
          <aside className="h-fit rounded-2xl border border-violet-100 bg-violet-50/50 p-5">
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
              max={Math.min(event.availableSeats, remainingTickets)}
              min="1"
              onChange={(input) => setTickets(Number(input.target.value))}
              type="number"
              value={tickets}
            />
            {user && (
              <p className="mt-2 text-sm text-slate-600">
                {remainingTickets} ticket{remainingTickets === 1 ? "" : "s"} remaining for this event
              </p>
            )}
            <p className="mt-3 flex justify-between text-sm text-slate-600"><span>Total</span><strong className="text-slate-900">{formatPrice(event.price * tickets)}</strong></p>
            {bookingUnavailable ? (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
                {event.isArchived
                  ? "This event is no longer available."
                  : event.availableSeats === 0
                    ? "This event is sold out."
                    : "This event has already started."}
              </p>
            ) : user ? (
              <button className="mt-4 min-h-11 w-full rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800 disabled:cursor-not-allowed disabled:opacity-60" disabled={submitting} onClick={bookTickets} type="button">
                {submitting ? "Opening checkout…" : "Continue Booking"}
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
