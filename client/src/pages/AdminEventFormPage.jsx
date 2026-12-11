import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../components/Button.jsx";
import { createEvent, getEvent, updateEvent } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

function toLocalDateTime(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

const emptyForm = {
  eventCode: "",
  name: "",
  description: "",
  venue: "",
  category: "Music",
  eventDate: "",
  price: "",
  totalSeats: "",
};

export default function AdminEventFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(editing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editing) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getEvent(id, { signal: controller.signal })
      .then((event) => {
        setForm({
          eventCode: event.eventCode || "",
          name: event.name,
          description: event.description,
          venue: event.venue,
          category: event.category,
          eventDate: toLocalDateTime(event.eventDate),
          price: String(event.price / 100),
          totalSeats: String(event.totalSeats),
        });
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load this event."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [editing, id]);

  const change = (key) => (event) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const pricePaise = Math.round(Number(form.price) * 100);
    const seats = Number(form.totalSeats);
    if (!form.eventCode.trim() && !editing) return setError("Enter an event code.");
    if (!form.name.trim() || !form.description.trim() || !form.venue.trim()) return setError("Complete all event details.");
    if (!form.eventDate || new Date(form.eventDate) <= new Date()) return setError("Choose a future event date and time.");
    if (!Number.isSafeInteger(pricePaise) || pricePaise < 0) return setError("Enter a valid ticket price in rupees.");
    if (!editing && (!Number.isSafeInteger(seats) || seats < 1)) return setError("Enter a positive whole number of seats.");

    const eventDate = new Date(form.eventDate).toISOString();
    const payload = editing
      ? {
          name: form.name.trim(),
          description: form.description.trim(),
          venue: form.venue.trim(),
          category: form.category,
          eventDate,
          price: pricePaise,
        }
      : {
          eventCode: form.eventCode.trim(),
          name: form.name.trim(),
          description: form.description.trim(),
          venue: form.venue.trim(),
          category: form.category,
          eventDate,
          price: pricePaise,
          totalSeats: seats,
        };
    setSubmitting(true);
    try {
      if (editing) await updateEvent(id, payload);
      else await createEvent(payload);
      navigate("/admin");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to save this event."));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">Loading event…</p>;
  }

  return (
    <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
      <Link className="text-sm font-semibold text-brand-700 hover:text-brand-800" to="/admin">← Back to dashboard</Link>
      <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Event management</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{editing ? "Edit event" : "Create event"}</h1>
        <p className="mt-2 text-sm text-slate-600">Event prices are submitted to the API as integer paise.</p>
        <form className="mt-7 grid gap-4 sm:grid-cols-2" noValidate onSubmit={submit}>
          {!editing && <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-code">Event code</label>
            <input className="form-control" id="event-code" onChange={change("eventCode")} value={form.eventCode} />
          </div>}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-name">Event name</label>
            <input className="form-control" id="event-name" onChange={change("name")} value={form.name} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-category">Category</label>
            <select className="form-control" id="event-category" onChange={change("category")} value={form.category}>
              {["Music", "Food", "Technology", "Arts", "Community"].map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-description">Description</label>
            <textarea className="form-control min-h-28" id="event-description" onChange={change("description")} value={form.description} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-venue">Venue</label>
            <input className="form-control" id="event-venue" onChange={change("venue")} value={form.venue} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-date">Date and time</label>
            <input className="form-control" id="event-date" onChange={change("eventDate")} type="datetime-local" value={form.eventDate} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-price">Ticket price (₹)</label>
            <input className="form-control" id="event-price" min="0" onChange={change("price")} step="0.01" type="number" value={form.price} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-seats">Total seats</label>
            <input className="form-control" disabled={editing} id="event-seats" min="1" onChange={change("totalSeats")} step="1" type="number" value={form.totalSeats} />
            {editing && <p className="mt-1 text-xs text-slate-500">Use Add seats from the dashboard to change capacity.</p>}
          </div>
          {error && <p aria-live="polite" role="alert" className="sm:col-span-2 text-sm font-medium text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button disabled={submitting} type="submit">{submitting ? "Saving…" : "Save event"}</Button>
            <Link className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" to="/admin">Cancel</Link>
          </div>
        </form>
      </div>
    </section>
  );
}
