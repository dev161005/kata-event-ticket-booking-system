import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BookingCard from "../components/BookingCard.jsx";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { cancelBooking, listMyBookings } from "../services/bookingService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

const pageSize = 20;

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listMyBookings({ page, limit: pageSize }, { signal: controller.signal })
      .then((result) => {
        setBookings(result.bookings);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load your bookings."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, refresh]);

  const confirmCancellation = async () => {
    if (!selectedBooking) return;
    setBusy(true);
    setError("");
    try {
      await cancelBooking(selectedBooking);
      setSelectedBooking(null);
      setNotice("Booking cancelled. It remains in your history.");
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to cancel this booking."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-container page-container--medium py-8 sm:py-10">
      <div className="mb-7 h-1.5 w-20 rounded-full bg-violet-600" />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Your account</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">My bookings</h1>
          <p className="mt-2 text-sm text-slate-600">View your ticket history and manage eligible bookings.</p>
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800" to="/events">Find an event</Link>
      </div>
      {notice && <p aria-live="polite" className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p aria-live="polite" role="alert" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      <div className="mt-7 space-y-4">
        {loading ? (
          <p aria-live="polite" className="py-10 text-center text-slate-600">Loading your bookings…</p>
        ) : bookings.length ? (
          bookings.map((booking) => (
            <BookingCard booking={booking} key={booking.id} onCancel={setSelectedBooking} />
          ))
        ) : (
          <EmptyState title="No bookings yet">
            Find something to look forward to.
            <span className="mt-4 block"><Link className="inline-flex min-h-11 items-center rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800" to="/events">Browse events</Link></span>
          </EmptyState>
        )}
      </div>
      {!loading && pagination.totalPages > 1 && (
        <nav aria-label="Booking pages" className="mt-8 flex items-center justify-center gap-3">
          <button className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} type="button">Previous</button>
          <span aria-live="polite" className="text-sm text-slate-600">Page {page} of {pagination.totalPages}</span>
          <button className="min-h-10 rounded-xl border border-slate-300 px-4 text-sm font-semibold disabled:opacity-50" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} type="button">Next</button>
        </nav>
      )}
      {selectedBooking && (
        <ConfirmDialog
          busy={busy}
          confirmLabel="Confirm cancellation"
          message="Cancel this booking? This action cannot be undone. Your booking history will be preserved."
          onCancel={() => setSelectedBooking(null)}
          onConfirm={confirmCancellation}
          title="Confirm cancellation"
        />
      )}
    </section>
  );
}
