import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Button from "../components/Button.jsx";
import EventImage from "../components/EventImage.jsx";
import {
  createEvent,
  deleteUploadedEventImage,
  getEvent,
  searchEventImage,
  updateEvent,
  uploadEventImage,
} from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

function toLocalDateTime(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function generateEventCode() {
  const webCrypto = globalThis.crypto;
  const random = webCrypto?.getRandomValues
    ? Array.from(webCrypto.getRandomValues(new Uint8Array(4)), (byte) =>
        byte.toString(16).padStart(2, "0")
      ).join("").toUpperCase()
    : Math.random().toString(36).slice(2, 10).toUpperCase();
  return `EVT-${random}-${Date.now().toString(36).toUpperCase()}`;
}

const emptyForm = {
  eventCode: "",
  name: "",
  description: "",
  venue: "",
  category: "Music",
  eventDate: "",
  endDate: "",
  price: "",
  totalSeats: "",
  imageUrl: "",
  imagePublicId: "",
  imageAlt: "",
  imageSource: "",
};

export default function AdminEventFormPage() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const [form, setForm] = useState(() =>
    editing ? emptyForm : { ...emptyForm, eventCode: generateEventCode() }
  );
  const [loading, setLoading] = useState(editing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [imageSearching, setImageSearching] = useState(false);
  const [imageMessage, setImageMessage] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);
  const [selectedPreview, setSelectedPreview] = useState("");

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
          endDate: event.endDate ? toLocalDateTime(event.endDate) : "",
          price: String(event.price / 100),
          totalSeats: String(event.totalSeats),
          imageUrl: event.imageUrl || "",
          imagePublicId: event.imagePublicId || "",
          imageAlt: event.imageAlt || "",
          imageSource: event.imageSource || "",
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

  const change = (key) => (event) => {
    const value = event.target.value;
    setForm((current) => ({
      ...current,
      [key]: value,
      ...(key === "imageUrl" && value.trim() !== current.imageUrl.trim()
        ? { imagePublicId: "", imageSource: "manual" }
        : {}),
    }));
  };

  const uploadSelectedImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type)) {
      setImageMessage("Select a JPG, PNG, WebP, or AVIF image.");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setImageMessage("Event image must be 4 MB or smaller.");
      return;
    }
    setSelectedImage(file);
    setSelectedPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setImageUploading(true);
    setImageMessage("");
    try {
      const uploaded = await uploadEventImage(file);
      setForm((current) => ({
        ...current,
        imageUrl: uploaded.imageUrl,
        imagePublicId: uploaded.imagePublicId,
        imageAlt: uploaded.imageAlt,
        imageSource: uploaded.imageSource,
      }));
      setImageMessage("Image uploaded successfully.");
    } catch (requestError) {
      setSelectedImage(null);
      setSelectedPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return "";
      });
      setImageMessage(getApiErrorMessage(requestError, "Unable to upload event image."));
    } finally {
      setImageUploading(false);
    }
  };

  const removeSelectedImage = async () => {
    if (selectedImage && form.imageSource === "cloudinary" && form.imagePublicId) {
      try {
        await deleteUploadedEventImage(form.imagePublicId);
      } catch (requestError) {
        setImageMessage(getApiErrorMessage(
          requestError,
          "Unable to remove the uploaded image."
        ));
        return;
      }
    }
    setSelectedImage(null);
    setSelectedPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
    setForm((current) => ({
      ...current,
      imageUrl: "",
      imagePublicId: "",
      imageAlt: "",
      imageSource: "",
    }));
    setImageMessage("Selected image removed.");
  };

  const findImage = async () => {
    if (!form.name.trim() || !form.category) {
      setImageMessage("Enter an event name and category before searching.");
      return;
    }
    setImageSearching(true);
    setImageMessage("");
    try {
      const image = await searchEventImage({
        name: form.name,
        category: form.category,
        description: form.description,
      });
      setForm((current) => ({
        ...current,
        imageUrl: image.imageUrl,
        imagePublicId: "",
        imageAlt: image.imageAlt,
        imageSource: image.imageSource,
      }));
      setImageMessage(image.imageSource === "local-category-fallback"
        ? "Category fallback selected."
        : "Matching image selected.");
    } catch (requestError) {
      setImageMessage(getApiErrorMessage(requestError, "Unable to search for an image."));
    } finally {
      setImageSearching(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting || imageUploading) return;
    setError("");
    const pricePaise = Math.round(Number(form.price) * 100);
    const seats = Number(form.totalSeats);
    if (!form.name.trim() || !form.description.trim() || !form.venue.trim()) return setError("Complete all event details.");
    if (!form.eventDate || new Date(form.eventDate) <= new Date()) return setError("Choose a future event date and time.");
    if (!Number.isSafeInteger(pricePaise) || pricePaise < 0) return setError("Enter a valid ticket price in rupees.");
    if (!editing && (!Number.isSafeInteger(seats) || seats < 1)) return setError("Enter a positive whole number of seats.");

    const eventDate = new Date(form.eventDate).toISOString();
    const endDate = form.endDate ? new Date(form.endDate).toISOString() : undefined;
    if (endDate && new Date(endDate) <= new Date(form.eventDate)) return setError("Choose an end date and time after the start.");
    const payload = editing
      ? {
          name: form.name.trim(),
          description: form.description.trim(),
          venue: form.venue.trim(),
          category: form.category,
          eventDate,
          ...(endDate ? { endDate } : {}),
          price: pricePaise,
          imageUrl: form.imageUrl.trim(),
          imagePublicId: form.imagePublicId.trim(),
          imageAlt: form.imageAlt.trim(),
          imageSource: form.imageSource.trim(),
        }
      : {
            eventCode: form.eventCode,
          name: form.name.trim(),
          description: form.description.trim(),
          venue: form.venue.trim(),
          category: form.category,
          eventDate,
          ...(endDate ? { endDate } : {}),
          price: pricePaise,
          totalSeats: seats,
          ...(form.imageUrl.trim() ? {
            imageUrl: form.imageUrl.trim(),
            imagePublicId: form.imagePublicId.trim(),
            imageAlt: form.imageAlt.trim(),
            imageSource: form.imageSource.trim(),
          } : {}),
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
    <section className="admin-page-container admin-page-container--medium">
      <Link className="text-sm font-semibold text-violet-700 hover:text-violet-800" to="/admin/events">← Back to event management</Link>
      <div className="mt-5 rounded-3xl border border-violet-100 bg-white p-6 shadow-lg shadow-violet-950/5 sm:p-8">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Event management</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{editing ? "Edit event" : "Create event"}</h1>
        <p className="mt-2 text-sm text-slate-600">Event prices are submitted to the API as integer paise.</p>
        <form className="mt-7 grid gap-4 sm:grid-cols-2" noValidate onSubmit={submit}>
          {!editing && <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-code">Event code</label>
            <input
              className="form-control bg-slate-50 font-mono"
              id="event-code"
              readOnly
              value={form.eventCode}
            />
            <p className="mt-1 text-xs text-slate-500">Generated automatically. Event codes are unique and cannot be changed.</p>
          </div>}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-name">Event name</label>
            <input className="form-control" id="event-name" onChange={change("name")} value={form.name} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-category">Category</label>
            <select className="form-control" id="event-category" onChange={change("category")} value={form.category}>
              {["Music", "Conference", "Sports", "Theatre", "Arts", "Technology", "Festival", "Business", "Entertainment", "Food", "Community"].map((category) => <option key={category}>{category}</option>)}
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
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-date">Start date and time</label>
            <input className="form-control" id="event-date" onChange={change("eventDate")} type="datetime-local" value={form.eventDate} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-end-date">End date</label>
            <input className="form-control" id="event-end-date" onChange={change("endDate")} type="datetime-local" value={form.endDate} />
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
          <div className="sm:col-span-2">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-800">Event image</p>
                <p className="mt-1 text-xs text-slate-500">Search by title, or replace with a manual HTTP/HTTPS URL.</p>
              </div>
              <Button disabled={imageSearching || imageUploading || submitting} onClick={findImage} type="button" variant="secondary">
                {imageSearching ? "Searching…" : "Find matching image"}
              </Button>
            </div>
            <div className="mt-3 rounded-xl border border-dashed border-violet-300 bg-violet-50/40 p-4">
              <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-image-upload">Event Image</label>
              <input
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="block w-full text-sm text-slate-600 file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-violet-700 file:px-4 file:font-semibold file:text-white hover:file:bg-violet-800"
                disabled={imageUploading || submitting}
                id="event-image-upload"
                onChange={uploadSelectedImage}
                type="file"
              />
              {imageUploading && <p aria-live="polite" className="mt-2 text-sm text-violet-700">Uploading image…</p>}
              {(selectedImage || form.imageUrl) && (
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {selectedPreview && (
                    <img alt="Selected event preview" className="h-24 w-36 rounded-lg object-cover" src={selectedPreview} />
                  )}
                  {selectedImage && <span className="text-xs text-slate-600">{selectedImage.name}</span>}
                  <Button disabled={imageUploading || submitting} onClick={removeSelectedImage} type="button" variant="secondary">
                    Remove selected image
                  </Button>
                </div>
              )}
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-[16rem_1fr]">
              <EventImage
                aspectClassName="aspect-[16/10]"
                className="rounded-xl border border-slate-200"
                event={{ name: form.name, category: form.category, imageUrl: form.imageUrl, imageAlt: form.imageAlt }}
              />
              <div className="grid gap-3">
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-image-url">Image URL</label>
                  <input className="form-control" id="event-image-url" onChange={change("imageUrl")} placeholder="https://..." value={form.imageUrl} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-image-alt">Image alt text</label>
                  <input className="form-control" id="event-image-alt" onChange={change("imageAlt")} value={form.imageAlt} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-image-source">Image source / attribution</label>
                  <input className="form-control" id="event-image-source" onChange={change("imageSource")} value={form.imageSource} />
                </div>
              </div>
            </div>
            {imageMessage && <p aria-live="polite" className="mt-2 text-sm text-violet-700">{imageMessage}</p>}
          </div>
          {error && <p aria-live="polite" role="alert" className="sm:col-span-2 text-sm font-medium text-rose-700">{error}</p>}
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <Button disabled={submitting || imageUploading} type="submit">{submitting ? "Saving…" : "Save event"}</Button>
            <Link className="inline-flex min-h-11 items-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50" to="/admin">Cancel</Link>
          </div>
        </form>
      </div>
    </section>
  );
}
