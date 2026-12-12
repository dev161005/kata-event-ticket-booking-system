import { Armchair, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import ConfirmDialog from "../components/ConfirmDialog.jsx";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import ToastNotification from "../components/ToastNotification.jsx";
import { addEventSeats, getEvent, listEvents } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";

export default function SeatManagementPage() {
  const [events, setEvents] = useState([]);
  const [event, setEvent] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [quantity, setQuantity] = useState("10");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listEvents({ page: 1, limit: 100, sortBy: "date", order: "asc" }, { signal: controller.signal })
      .then(({ events: result }) => setEvents(result))
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load events."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const loadEvent = async (id) => {
    setSelectedId(id);
    setEvent(null);
    if (!id) return;
    setError("");
    try {
      setEvent(await getEvent(id));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load event capacity."));
    }
  };

  const submit = async () => {
    const parsed = Number(quantity);
    if (!Number.isSafeInteger(parsed) || parsed < 1) {
      setError("Enter a positive whole number of seats.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await addEventSeats(selectedId, parsed);
      setEvent(updated);
      setNotice(`${parsed} seats added.`);
      setConfirming(false);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to add seats."));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="admin-page-container admin-page-container--medium">
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Capacity</p>
      <h1 className="mt-2 text-3xl font-bold text-slate-950">Seat management</h1>
      <p className="mt-2 text-sm text-slate-600">Add seats to an active event and refresh its current capacity.</p>

      {loading ? (
        <LoadingSkeleton className="mt-7" rows={2} />
      ) : (
        <div className="mt-7 rounded-3xl border border-violet-100 bg-white p-6 shadow-sm sm:p-8">
          <label className="block text-sm font-semibold text-slate-700" htmlFor="seat-event">Event</label>
          <select className="form-control mt-2" id="seat-event" onChange={(input) => loadEvent(input.target.value)} value={selectedId}>
            <option value="">Select an event</option>
            {events.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>

          {event && (
            <>
              <div className="mt-6 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-violet-50 p-5"><p className="text-xs font-bold uppercase text-violet-700">Event date</p><p className="mt-2 font-semibold text-slate-900">{formatDate(event.eventDate)}</p></div>
                <div className="rounded-2xl bg-violet-50 p-5"><p className="text-xs font-bold uppercase text-violet-700">Total capacity</p><p className="mt-2 text-2xl font-bold text-slate-950">{event.totalSeats}</p></div>
                <div className="rounded-2xl bg-violet-50 p-5"><p className="text-xs font-bold uppercase text-violet-700">Available seats</p><p className="mt-2 text-2xl font-bold text-slate-950">{event.availableSeats}</p></div>
              </div>
              <p className="mt-5 text-sm text-slate-600">{event.venue} · {formatPrice(event.price)}</p>
              <label className="mt-6 block text-sm font-semibold text-slate-700" htmlFor="additional-seats">Additional seats</label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input className="form-control sm:max-w-44" id="additional-seats" min="1" onChange={(input) => setQuantity(input.target.value)} step="1" type="number" value={quantity} />
                <button className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 font-semibold text-white hover:bg-violet-800" onClick={() => setConfirming(true)} type="button">
                  <Plus aria-hidden="true" size={18} /> Add seats
                </button>
              </div>
            </>
          )}
          {error && <p aria-live="polite" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}</p>}
        </div>
      )}

      {confirming && event && (
        <ConfirmDialog
          busy={busy}
          confirmLabel="Confirm seat increase"
          message={`Add ${quantity} seats to ${event.name}? Current available seats: ${event.availableSeats}.`}
          onCancel={() => setConfirming(false)}
          onConfirm={submit}
          title="Confirm seat increase"
        />
      )}
      <ToastNotification message={notice} onClose={() => setNotice("")} />
    </section>
  );
}
