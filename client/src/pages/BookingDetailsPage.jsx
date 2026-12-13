import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { cancelBooking, getBooking } from "../services/bookingService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";
import { useAuth } from "../context/AuthContext.jsx";

export default function BookingDetailsPage() {
  const { id } = useParams();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    const controller = new AbortController();
    setBooking(null);
    setLoading(true);
    setError("");
    getBooking(id, { signal: controller.signal })
      .then(setBooking)
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load this booking."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  const canCancel =
    booking?.status === "confirmed" &&
    booking.eventDate &&
    new Date(booking.eventDate) > new Date();

  const confirmCancellation = async () => {
    setBusy(true);
    setError("");
    try {
      setBooking(await cancelBooking(booking.id));
      setConfirming(false);
      setNotice("Booking cancelled. It remains in your history.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to cancel this booking."));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">Loading booking…</p>;
  }
  if (error && !booking) {
    return <section className="page-container page-container--narrow py-12"><p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p></section>;
  }
  if (!booking) {
    return <section className="page-container page-container--narrow py-12"><h1 className="text-2xl font-bold text-slate-950">Booking not found</h1></section>;
  }

  return (
    <section className="page-container page-container--narrow py-8 sm:py-10">
      <Link className="text-sm font-semibold text-brand-700 hover:text-brand-800" to="/my-bookings">← Back to my bookings</Link>
      <div className="mt-5 rounded-3xl border border-violet-100 bg-white p-6 shadow-lg shadow-violet-950/5 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Booking reference</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Booking details</h1>
            <p className="mt-2 font-mono text-sm text-slate-500">{booking.id}</p>
          </div>
          <StatusBadge status={booking.status} />
        </div>
        <dl className="mt-8 grid gap-5 border-t border-slate-100 pt-6 sm:grid-cols-2">
          <div><dt className="text-sm text-slate-500">Event</dt><dd className="mt-1 font-semibold text-slate-900">{booking.eventName || "Event details unavailable"}</dd></div>
          <div><dt className="text-sm text-slate-500">Event date</dt><dd className="mt-1 font-semibold text-slate-900">{booking.eventDate ? formatDate(booking.eventDate) : "Unavailable"}</dd></div>
          <div><dt className="text-sm text-slate-500">Venue</dt><dd className="mt-1 font-semibold text-slate-900">{booking.venue || "Unavailable"}</dd></div>
          <div><dt className="text-sm text-slate-500">Tickets</dt><dd className="mt-1 font-semibold text-slate-900">{booking.tickets}</dd></div>
          <div><dt className="text-sm text-slate-500">Original price per ticket</dt><dd className="mt-1 font-semibold text-slate-900">{formatPrice(booking.pricePerTicket)}</dd></div>
          <div><dt className="text-sm text-slate-500">Total</dt><dd className="mt-1 font-semibold text-slate-900">{formatPrice(booking.totalPrice)}</dd></div>
          <div><dt className="text-sm text-slate-500">Booking date</dt><dd className="mt-1 font-semibold text-slate-900">{formatDate(booking.bookingDate)}</dd></div>
          {user?.email && (
            <div className="sm:col-span-2">
              <dt className="text-sm text-slate-500">Booking communication email</dt>
              <dd className="mt-1 font-semibold text-slate-900">{user.email}</dd>
              <p className="mt-1 text-xs text-slate-500">Confirmation and cancellation emails are sent only after the backend confirms the state change.</p>
            </div>
          )}
        </dl>
        {notice && <p aria-live="polite" className="mt-4 text-sm text-emerald-700">{notice}</p>}
        {error && <p aria-live="polite" role="alert" className="mt-4 text-sm text-rose-700">{error}</p>}
        {["confirmed", "cancelled"].includes(booking.status) && (
          <Link className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800" to={`/my-tickets/${booking.id}`}>View individual tickets</Link>
        )}
        {canCancel && <button className="mt-5 min-h-11 rounded-xl border border-rose-200 px-4 font-semibold text-rose-700 hover:bg-rose-50" onClick={() => setConfirming(true)} type="button">Cancel booking</button>}
      </div>
      {confirming && (
        <ConfirmDialog
          busy={busy}
          confirmLabel="Confirm cancellation"
          message="Cancel this booking? This action cannot be undone. Your booking history will be preserved."
          onCancel={() => setConfirming(false)}
          onConfirm={confirmCancellation}
          title="Confirm cancellation"
        />
      )}
    </section>
  );
}
