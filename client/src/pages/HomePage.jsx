import { ArrowRight, CalendarDays, Music2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import EventGrid from "../components/EventGrid.jsx";
import { listEvents } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

export default function HomePage() {
  const [featuredEvents, setFeaturedEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listEvents({ limit: 3, sortBy: "date", order: "asc" }, { signal: controller.signal })
      .then(({ events }) => setFeaturedEvents(events))
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load featured events."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-2 lg:px-10 lg:py-24">
        <div>
          <p className="mb-6 inline-flex items-center gap-2 rounded-full bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-800">
            <Sparkles aria-hidden="true" size={16} />
            A fresh way to find your next favorite experience
          </p>
          <h1 className="max-w-2xl text-5xl font-bold leading-[1.08] tracking-tight text-slate-950 sm:text-6xl">
            Make room for
            <span className="mt-2 block text-brand-700">moments that matter.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
            Find live music, local food, creative gatherings, and the people you
            want to share them with.
          </p>
          <Link
            className="mt-9 inline-flex min-h-12 items-center gap-2 rounded-xl bg-brand-700 px-6 py-3.5 font-semibold text-white transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"
            to="/events"
          >
            Browse events
            <ArrowRight aria-hidden="true" size={18} />
          </Link>
          <form action="/events" className="mt-7 flex max-w-lg flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm sm:flex-row">
            <label className="sr-only" htmlFor="home-event-search">Search events</label>
            <input
              className="min-h-11 min-w-0 flex-1 rounded-xl px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              id="home-event-search"
              name="search"
              placeholder="Try jazz, food, or a city"
              type="search"
            />
            <button className="min-h-11 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-700" type="submit">
              Search
            </button>
          </form>
        </div>

        <div
          aria-hidden="true"
          className="relative mx-auto flex aspect-[1.08] w-full max-w-lg items-center justify-center overflow-hidden rounded-[2rem] bg-brand-700 p-8 sm:p-12"
        >
          <div className="absolute -right-20 -top-20 size-64 rounded-full border border-white/15" />
          <div className="absolute -bottom-28 -left-16 size-80 rounded-full border border-white/15" />
          <div className="relative w-full max-w-sm rounded-3xl bg-white p-7 shadow-2xl shadow-blue-950/20 sm:p-9">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
              <CalendarDays aria-hidden="true" size={23} />
            </span>
            <p className="mt-8 text-sm font-semibold uppercase tracking-[0.16em] text-brand-700">
              Find a date to look forward to
            </p>
            <p className="mt-3 text-2xl font-bold leading-snug text-slate-950">
              Local discoveries. Unforgettable nights.
            </p>
            <div className="mt-8 h-1.5 w-20 rounded-full bg-brand-100">
              <div className="h-full w-2/3 rounded-full bg-brand-600" />
            </div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 lg:px-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">Made for your kind of day</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Explore by mood</h2>
            </div>
            <Link className="inline-flex items-center gap-2 text-sm font-bold text-brand-700 hover:text-brand-800" to="/events">
              All events <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["Music", "Food", "Technology", "Arts"].map((category) => (
              <Link
                className="flex min-h-20 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 font-semibold text-slate-900 shadow-sm hover:border-brand-200 hover:text-brand-700"
                key={category}
                to={`/events?category=${encodeURIComponent(category)}`}
              >
                <span className="flex size-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Music2 aria-hidden="true" size={19} />
                </span>
                {category}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">Coming up</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Popular near you</h2>
          </div>
          <Link className="hidden text-sm font-bold text-brand-700 hover:text-brand-800 sm:inline" to="/events">See all events</Link>
        </div>
        {loading ? (
          <p aria-live="polite" className="text-slate-600">Loading events…</p>
        ) : error ? (
          <p role="alert" className="text-sm text-rose-700">{error}</p>
        ) : featuredEvents.length ? (
          <EventGrid events={featuredEvents} />
        ) : (
          <p className="text-slate-600">No upcoming events are available yet.</p>
        )}
      </section>

      <section id="about" className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-10">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-700">
            About EventBook
          </p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Built around the moments you look forward to.
          </h2>
          <p className="mt-4 max-w-2xl leading-7 text-slate-600">
            EventBook brings local experiences together in one place, making it
            easy to discover events and manage your tickets.
          </p>
        </div>
      </section>
    </>
  );
}
