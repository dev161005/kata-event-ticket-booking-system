import { useEffect, useState } from "react";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { listAdminBookings } from "../services/adminService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listAdminBookings({ page: pagination.page, limit: pagination.limit }, { signal: controller.signal })
      .then((result) => {
        setBookings(result.bookings);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load bookings."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [pagination.page]);

  return (
    <section className="admin-page-container">
      <h1 className="text-3xl font-bold text-slate-950">Bookings</h1>
      <p className="mt-2 text-sm text-slate-600">Valid booking records ordered newest first</p>
      {error && <p aria-live="polite" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}</p>}
      {loading ? <LoadingSkeleton className="mt-6" rows={5} /> : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-violet-100 bg-white shadow-sm">
          <table className="w-full text-left text-sm" style={{ minWidth: "900px" }}>
            <thead className="bg-violet-50/60 text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-5 py-4">Reference</th><th className="px-5 py-4">User</th><th className="px-5 py-4">Event</th><th className="px-5 py-4">Date</th><th className="px-5 py-4">Tickets</th><th className="px-5 py-4">Amount</th><th className="px-5 py-4">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.length ? bookings.map((booking) => (
                <tr key={booking.id}>
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">{booking.bookingReference}</td>
                  <td className="px-5 py-4"><p className="font-semibold text-slate-900">{booking.userName}</p><p className="text-xs text-slate-500">{booking.userEmail}</p></td>
                  <td className="px-5 py-4 text-slate-600">{booking.eventName}</td>
                  <td className="px-5 py-4 text-slate-600">{formatDate(booking.bookingDate, { dateStyle: "medium", timeStyle: undefined })}</td>
                  <td className="px-5 py-4 text-slate-600">{booking.tickets}</td>
                  <td className="px-5 py-4 font-semibold text-slate-900">{formatPrice(booking.amount)}</td>
                  <td className="px-5 py-4"><StatusBadge status={booking.status} /></td>
                </tr>
              )) : <tr><td className="p-8 text-center text-slate-500" colSpan={7}>No bookings found.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {pagination.totalPages > 1 && (
        <nav aria-label="Admin booking pages" className="mt-6 flex justify-center gap-3">
          <button className="rounded-xl border px-4 py-2 text-sm" disabled={pagination.page <= 1} onClick={() => setPagination((value) => ({ ...value, page: value.page - 1 }))} type="button">Previous</button>
          <span className="py-2 text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button className="rounded-xl border px-4 py-2 text-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination((value) => ({ ...value, page: value.page + 1 }))} type="button">Next</button>
        </nav>
      )}
    </section>
  );
}
