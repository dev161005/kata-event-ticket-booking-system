import { CalendarDays, CirclePlus, IndianRupee, Ticket, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { getDashboardStats } from "../services/adminService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";
import { addEventSeats, listEvents } from "../services/eventService.js";
import EventImage from "../components/EventImage.jsx";
import Button from "../components/Button.jsx";
import { getEventStatus } from "../utils/format.js";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [events, setEvents] = useState([]);
  const [eventLoading, setEventLoading] = useState(true);
  const [eventError, setEventError] = useState("");
  const [seatAdds, setSeatAdds] = useState({});
  const [pendingAction, setPendingAction] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getDashboardStats()
      .then(setStats)
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load dashboard statistics."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setEventLoading(true);
    listEvents({ page: 1, limit: 20, sortBy: "date", order: "asc" }, { signal: controller.signal })
      .then((result) => setEvents(result.events || []))
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setEventError(getApiErrorMessage(requestError, "Unable to load event management data."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setEventLoading(false);
      });
    return () => controller.abort();
  }, []);

  const addSeats = async (event) => {
    const quantity = Number(seatAdds[event.id] ?? "10");
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      setEventError("Enter a positive whole number of seats.");
      return;
    }
    setPendingAction(event.id);
    setEventError("");
    try {
      await addEventSeats(event.id, quantity);
      setNotice("Seats added.");
      const result = await listEvents({ page: 1, limit: 20, sortBy: "date", order: "asc" });
      setEvents(result.events || []);
    } catch (requestError) {
      setEventError(getApiErrorMessage(requestError, "Unable to add seats."));
    } finally {
      setPendingAction("");
    }
  };

  const cards = stats ? [
    { label: "Total events", detail: "Non-archived events", value: stats.totalEvents, icon: CalendarDays },
    { label: "Total booking tickets", detail: "Confirmed tickets only", value: stats.totalBookings, icon: Ticket },
    { label: "Total users", detail: "Registered customers", value: stats.totalUsers, icon: UsersRound },
    { label: "Total revenue", detail: "Captured, not refunded", value: formatPrice(stats.totalRevenue), icon: IndianRupee },
  ] : [];

  return (
    <section className="admin-page-container">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-950">Admin Dashboard</h1>
          <p className="mt-2 text-sm text-slate-600">Overview of your platform</p>
        </div>
        <span className="flex size-11 items-center justify-center rounded-full bg-violet-100 text-sm font-bold text-violet-800">A</span>
      </div>
      <div className="mt-5 flex justify-end">
        <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 font-semibold text-white hover:bg-violet-800" to="/admin/events/new">
          <CirclePlus aria-hidden="true" size={18} /> Create event
        </Link>
      </div>

      {error && <p aria-live="polite" className="mt-6 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}</p>}
      {loading ? (
        <LoadingSkeleton className="mt-7" rows={4} />
      ) : stats ? (
        <>
          <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ label, detail, value, icon: Icon }) => (
              <article className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm" key={label}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-600">{label}</p>
                    <p className="mt-1 text-xs text-slate-400">{detail}</p>
                  </div>
                  <span className="flex size-11 items-center justify-center rounded-xl bg-violet-50 text-violet-700"><Icon aria-hidden="true" size={21} /></span>
                </div>
                <p className="mt-5 text-2xl font-bold text-slate-950">{value}</p>
              </article>
            ))}
          </div>

          <section className="mt-8 overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-violet-100 px-5 py-4">
              <h2 className="font-bold text-slate-950">Recent Bookings</h2>
              <Link aria-label="View all bookings" className="text-sm font-semibold text-violet-700 hover:text-violet-900" to="/admin/bookings">View All</Link>
            </div>
            {!stats.recentBookings.length ? (
              <p className="p-8 text-center text-sm text-slate-500">No recent bookings.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-190 text-left text-sm">
                  <thead className="bg-violet-50/60 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-5 py-3">User</th>
                      <th className="px-5 py-3">Event</th>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Tickets</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.recentBookings.map((booking) => (
                      <tr key={booking.id}>
                        <td className="px-5 py-4 font-semibold text-slate-900">{booking.userName}</td>
                        <td className="px-5 py-4 text-slate-600">{booking.eventName}</td>
                        <td className="px-5 py-4 text-slate-600">{formatDate(booking.bookingDate, { dateStyle: "medium", timeStyle: undefined })}</td>
                        <td className="px-5 py-4 text-slate-600">{booking.tickets}</td>
                        <td className="px-5 py-4 font-semibold text-slate-900">{formatPrice(booking.amount)}</td>
                        <td className="px-5 py-4"><StatusBadge status={booking.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
      <p className="mt-3 text-xs text-slate-500">Archived events: Not available. The event API lists active events only; it does not provide an archived-event count.</p>
      <section className="mt-8 overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-violet-100 px-5 py-4">
          <h2 className="font-bold text-slate-950">Event management</h2>
          <Link className="text-sm font-semibold text-violet-700" to="/admin/events">Open event workspace</Link>
        </div>
        {notice && <p aria-live="polite" className="px-5 pt-4 text-sm font-medium text-emerald-700">{notice}</p>}
        {eventError && <p aria-live="polite" role="alert" className="px-5 pt-4 text-sm font-medium text-rose-700">{eventError}</p>}
        {eventLoading ? (
          <p className="p-8 text-center text-sm text-slate-500">Loading events…</p>
        ) : events.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-190 text-left text-sm">
              <thead className="bg-violet-50/60 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3">Event</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Price</th><th className="px-5 py-3">Seats</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((event) => (
                  <tr key={event.id}>
                    <td className="px-5 py-4">
                      <div className="flex min-w-52 items-center gap-3">
                        <EventImage aspectClassName="aspect-[4/3] w-16 shrink-0" className="rounded-lg" event={event} />
                        <div><p className="font-semibold text-slate-900">{event.name}</p><p className="mt-1 text-xs text-slate-500">{event.category} · {event.venue}</p></div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-slate-600">{formatDate(event.eventDate)}</td>
                    <td className="px-5 py-4 text-slate-600">{formatPrice(event.price)}</td>
                    <td className="px-5 py-4 text-slate-600">{event.availableSeats}/{event.totalSeats}</td>
                    <td className="px-5 py-4"><StatusBadge status={getEventStatus(event)} /></td>
                    <td className="px-5 py-4">
                      <Link className="font-semibold text-violet-700" to={`/admin/events/${event.id}/edit`}>Edit</Link>
                      <div className="mt-2 flex gap-2">
                        <label className="sr-only" htmlFor={`seat-add-${event.id}`}>Seats to add for {event.name}</label>
                        <input className="w-20 rounded-lg border border-slate-300 px-2 py-1.5" id={`seat-add-${event.id}`} min="1" onChange={(input) => setSeatAdds((current) => ({ ...current, [event.id]: input.target.value }))} type="number" value={seatAdds[event.id] ?? "10"} />
                        <Button className="min-h-9 px-2 text-xs" disabled={pendingAction === event.id} onClick={() => addSeats(event)} variant="secondary">Add seats</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="p-8 text-center text-slate-600">No active events are available.</p>}
      </section>
    </section>
  );
}
