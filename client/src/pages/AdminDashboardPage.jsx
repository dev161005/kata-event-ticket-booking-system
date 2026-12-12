import { Archive, CalendarDays, CirclePlus, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../components/Button.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import EventImage from "../components/EventImage.jsx";
import { addEventSeats, archiveEvent, listEvents } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice, getEventStatus } from "../utils/format.js";

const pageSize = 20;

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [total, setTotal] = useState(0);
  const [upcomingTotal, setUpcomingTotal] = useState(0);
  const [seatAdds, setSeatAdds] = useState({});
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([
      listEvents({ page, limit: pageSize, sortBy: "date", order: "asc" }, { signal: controller.signal }),
      listEvents({ startDate: new Date().toISOString(), page: 1, limit: 1 }, { signal: controller.signal }),
    ])
      .then(([eventResult, upcomingResult]) => {
        setEvents(eventResult.events);
        setTotal(eventResult.pagination.total);
        setUpcomingTotal(upcomingResult.pagination.total);
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load event management data."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, refresh]);

  const changeSeats = (id, value) =>
    setSeatAdds((current) => ({ ...current, [id]: value }));

  const runEventAction = async (id, action, quantity) => {
    setPendingAction(id);
    setError("");
    setNotice("");
    try {
      if (action === "archive") {
        await archiveEvent(id);
        setNotice("Event archived.");
      } else {
        const parsedQuantity = Number(quantity);
        if (!Number.isSafeInteger(parsedQuantity) || parsedQuantity < 1) {
          setError("Enter a positive whole number of seats.");
          return;
        }
        await addEventSeats(id, parsedQuantity);
        setNotice("Seats added.");
      }
      setRefresh((value) => value + 1);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to update this event."));
    } finally {
      setPendingAction("");
    }
  };

  const statCards = [
    ["Active events", total, CalendarDays],
    ["Upcoming events", upcomingTotal, UsersRound],
    ["Archived events", "Not available", Archive],
  ];

  return (
    <section className="admin-page-container">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Event operations</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Admin dashboard</h1>
          <p className="mt-2 text-sm text-slate-600">Manage events using your administrator account.</p>
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 font-semibold text-white hover:bg-brand-800" to="/admin/events/new">
          <CirclePlus aria-hidden="true" size={18} /> Create event
        </Link>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        {statCards.map(([label, count, Icon]) => (
          <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-slate-600">{label}</p>
              <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon aria-hidden="true" size={18} /></span>
            </div>
            <p className="mt-4 text-2xl font-bold text-slate-950">{count}</p>
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">The event API lists active events only; it does not provide an archived-event count.</p>

      {notice && <p aria-live="polite" className="mt-5 text-sm font-medium text-emerald-700">{notice}</p>}
      {error && <p aria-live="polite" role="alert" className="mt-5 text-sm font-medium text-rose-700">{error}</p>}
      <section className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="font-bold text-slate-950">Event management</h2>
          <span className="text-sm text-slate-500">{total} active</span>
        </div>
        {loading ? (
          <p aria-live="polite" className="p-8 text-center text-slate-600">Loading events…</p>
        ) : events.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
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
                      <div className="flex items-center gap-2">
                        <Link className="font-semibold text-brand-700 hover:text-brand-800" to={`/admin/events/${event.id}/edit`}>Edit</Link>
                        <button className="font-semibold text-rose-700 hover:text-rose-800 disabled:opacity-50" disabled={pendingAction === event.id} onClick={() => runEventAction(event.id, "archive")} type="button">Archive</button>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <label className="sr-only" htmlFor={`seat-add-${event.id}`}>Seats to add for {event.name}</label>
                        <input className="w-20 rounded-lg border border-slate-300 px-2 py-1.5" id={`seat-add-${event.id}`} min="1" onChange={(input) => changeSeats(event.id, input.target.value)} type="number" value={seatAdds[event.id] ?? "10"} />
                        <Button className="min-h-9 px-2 text-xs" disabled={pendingAction === event.id} onClick={() => runEventAction(event.id, "add-seats", seatAdds[event.id] ?? "10")} variant="secondary">Add seats</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-slate-600">No active events are available.</p>
        )}
      </section>
      {!loading && total > pageSize && (
        <nav aria-label="Admin event pages" className="mt-6 flex items-center justify-center gap-3">
          <Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} variant="secondary">Previous</Button>
          <span aria-live="polite" className="text-sm text-slate-600">Page {page} of {Math.ceil(total / pageSize)}</span>
          <Button disabled={page >= Math.ceil(total / pageSize)} onClick={() => setPage((value) => value + 1)} variant="secondary">Next</Button>
        </nav>
      )}
    </section>
  );
}
