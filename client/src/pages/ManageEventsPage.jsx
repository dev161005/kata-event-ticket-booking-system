import { Archive, Eye, Pencil, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import EmptyState from "../components/EmptyState.jsx";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import ToastNotification from "../components/ToastNotification.jsx";
import EventImage from "../components/EventImage.jsx";
import { archiveEvent, listEvents } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice, getEventStatus } from "../utils/format.js";

export default function ManageEventsPage() {
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("active");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listEvents(
      {
        page,
        limit: 20,
        sortBy: "date",
        order: "asc",
        ...(search.trim() ? { search } : {}),
        ...(category ? { category } : {}),
      },
      { signal: controller.signal }
    )
      .then((result) => {
        setEvents(result.events);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load events."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, search, category]);

  const confirmArchive = async () => {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      await archiveEvent(selected.id);
      setNotice(`${selected.name} archived.`);
      setSelected(null);
      setPage(1);
      setSearch((value) => value);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to archive this event."));
      setSelected(null);
    } finally {
      setBusy(false);
    }
  };

  const displayedEvents = status === "all"
    ? events
    : events.filter((event) =>
        status === "archived" ? event.isArchived : !event.isArchived
      );

  return (
    <section className="admin-page-container">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Event operations</p>
          <h1 className="mt-2 text-3xl font-bold text-slate-950">Manage events</h1>
        </div>
        <Link className="inline-flex min-h-11 items-center justify-center rounded-xl bg-violet-700 px-5 font-semibold text-white hover:bg-violet-800" to="/admin/events/new">
          Add new event
        </Link>
      </div>

      <div className="mt-7 grid gap-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="relative">
          <span className="sr-only">Search events</span>
          <Search aria-hidden="true" className="absolute left-4 top-3.5 text-violet-500" size={17} />
          <input className="form-control form-control-with-icon" onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search event name" value={search} />
        </label>
        <label>
          <span className="sr-only">Category</span>
          <select className="form-control" onChange={(event) => { setCategory(event.target.value); setPage(1); }} value={category}>
            <option value="">All categories</option>
            {["Music", "Conference", "Sports", "Theatre", "Arts", "Technology", "Festival", "Business", "Entertainment", "Food", "Community"].map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select className="form-control" onChange={(event) => setStatus(event.target.value)} value={status}>
            <option value="active">Active events</option>
            <option value="archived">Archived events</option>
            <option value="all">All events</option>
          </select>
        </label>
      </div>

      {error && <p aria-live="polite" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}</p>}
      {loading ? (
        <LoadingSkeleton className="mt-6" rows={4} />
      ) : !displayedEvents.length ? (
        <div className="mt-6"><EmptyState title="No events found">Try changing your search or filters.</EmptyState></div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-violet-100 bg-white shadow-sm">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-violet-50/70 text-xs uppercase tracking-wide text-violet-900">
              <tr>
                <th className="px-5 py-4">Event</th><th className="px-5 py-4">Code</th><th className="px-5 py-4">Venue</th><th className="px-5 py-4">Date</th><th className="px-5 py-4">Price</th><th className="px-5 py-4">Seats</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {displayedEvents.map((event) => (
                <tr key={event.id}>
                  <td className="px-5 py-4">
                    <div className="flex min-w-48 items-center gap-3">
                      <EventImage aspectClassName="aspect-[4/3] w-16 shrink-0" className="rounded-lg" event={event} />
                      <div><p className="font-bold text-slate-900">{event.name}</p><p className="text-xs text-slate-500">{event.category}</p></div>
                    </div>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-slate-600">{event.eventCode}</td>
                  <td className="px-5 py-4 text-slate-600">{event.venue}</td>
                  <td className="px-5 py-4 text-slate-600">{formatDate(event.eventDate)}</td>
                  <td className="px-5 py-4 font-semibold text-slate-900">{formatPrice(event.price)}</td>
                  <td className="px-5 py-4 text-slate-600">{event.availableSeats}/{event.totalSeats}</td>
                  <td className="px-5 py-4"><StatusBadge status={getEventStatus(event)} /></td>
                  <td className="px-5 py-4">
                    <div className="flex gap-3">
                      <Link aria-label={`View ${event.name}`} className="text-violet-700" to={`/events/${event.id}`}><Eye aria-hidden="true" size={18} /></Link>
                      <Link aria-label={`Edit ${event.name}`} className="text-violet-700" to={`/admin/events/${event.id}/edit`}><Pencil aria-hidden="true" size={18} /></Link>
                      {!event.isArchived && <button aria-label={`Archive ${event.name}`} className="text-rose-700" onClick={() => setSelected(event)} type="button"><Archive aria-hidden="true" size={18} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && pagination.totalPages > 1 && (
        <nav aria-label="Manage event pages" className="mt-6 flex items-center justify-center gap-3">
          <button className="min-h-10 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} type="button">Previous</button>
          <span aria-live="polite" className="text-sm text-slate-600">Page {page} of {pagination.totalPages}</span>
          <button className="min-h-10 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} type="button">Next</button>
        </nav>
      )}
      {selected && (
        <ConfirmDialog
          busy={busy}
          confirmLabel="Archive event"
          message={`Archive ${selected.name}? Existing booking history will remain available.`}
          onCancel={() => setSelected(null)}
          onConfirm={confirmArchive}
          title="Archive event"
        />
      )}
      <ToastNotification message={notice} onClose={() => setNotice("")} />
    </section>
  );
}
