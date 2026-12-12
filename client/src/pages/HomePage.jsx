import { ArrowRight, CalendarDays, Ticket } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import EmptyState from "../components/EmptyState.jsx";
import EventGrid from "../components/EventGrid.jsx";
import HomeHero from "../components/HomeHero.jsx";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import { listEvents } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

export default function HomePage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    listEvents({ limit: 8, sortBy: "date", order: "asc", startDate: new Date().toISOString() }, { signal: controller.signal })
      .then(({ events: upcomingEvents }) => {
        if (!controller.signal.aborted) setEvents(upcomingEvents);
      })
      .catch((requestError) => {
        if (
          !controller.signal.aborted &&
          requestError.name !== "CanceledError" &&
          requestError.name !== "AbortError"
        ) {
          setError(getApiErrorMessage(requestError, "Unable to load featured events."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const featuredEvents = events.slice(0, 4);
  const upcomingEvents = events.slice(4, 8);

  return (
    <>
      <HomeHero />

      <section className="bg-[#f8f7fc] py-12 sm:py-16">
        <div className="page-container">
          <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">Handpicked for you</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Featured Events</h2>
              <p className="mt-2 text-slate-600">Don&apos;t miss out on these amazing events</p>
            </div>
            <Link className="inline-flex min-h-10 items-center gap-2 self-start font-semibold text-violet-700 transition hover:text-violet-900 sm:self-auto" to="/events">
              View All Events <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </div>
          {loading ? (
            <LoadingSkeleton className="sm:grid-cols-2 lg:grid-cols-4" rows={4} />
          ) : error ? (
            <p aria-live="polite" className="rounded-xl border border-rose-100 bg-white p-5 text-sm text-rose-700" role="alert">{error}</p>
          ) : featuredEvents.length ? (
            <EventGrid ariaLabel="Featured events" columns={4} events={featuredEvents} />
          ) : (
            <EmptyState title="No upcoming events yet">
              Check back soon or browse all events.
            </EmptyState>
          )}
        </div>
      </section>

      <section className="page-container py-5 sm:py-8">
        <div className="home-promo relative flex flex-col items-start gap-6 overflow-hidden rounded-3xl px-6 py-8 text-white shadow-xl shadow-violet-950/15 sm:px-9 sm:py-10 lg:flex-row lg:items-center lg:justify-between lg:px-12">
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#4c1d95]/95 via-[#6d28d9]/90 to-[#8b5cf6]/80" />
          <div aria-hidden="true" className="relative z-10 flex size-16 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white backdrop-blur sm:size-[4.5rem]">
            <Ticket aria-hidden="true" size={34} />
          </div>
          <div className="relative z-10 min-w-0 flex-1">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Get the Best Event Experience</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-violet-100 sm:text-base">
              Book your tickets today and be part of unforgettable moments!
            </p>
          </div>
          <Link className="relative z-10 inline-flex min-h-12 shrink-0 items-center gap-2 rounded-xl bg-white px-5 font-bold text-violet-800 shadow-lg transition hover:bg-violet-50" to="/events">
            Browse All Events <ArrowRight aria-hidden="true" size={17} />
          </Link>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="page-container">
          <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">Coming up next</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">Upcoming Events</h2>
              <p className="mt-2 text-slate-600">Plan ahead for the most anticipated events</p>
            </div>
            <Link className="inline-flex min-h-10 items-center gap-2 self-start font-semibold text-violet-700 transition hover:text-violet-900 sm:self-auto" to="/events">
              <CalendarDays aria-hidden="true" size={17} />
              View Calendar <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
          {loading ? (
            <LoadingSkeleton className="sm:grid-cols-2 lg:grid-cols-4" rows={4} />
          ) : error ? (
            <p aria-live="polite" className="rounded-xl border border-rose-100 bg-violet-50 p-5 text-sm text-rose-700" role="alert">{error}</p>
          ) : upcomingEvents.length ? (
            <EventGrid ariaLabel="Upcoming events" columns={4} compact events={upcomingEvents} startIndex={4} />
          ) : (
            <EmptyState title="More events are on the way">
              Browse the current events and check back for new dates.
            </EmptyState>
          )}
        </div>
      </section>

      <section className="border-t border-violet-100 bg-[#f8f7fc]" id="about">
        <div className="page-container py-12 sm:py-16">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">About EventBook</p>
          <h2 className="mt-3 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Book. Attend. Enjoy.
          </h2>
          <p className="mt-4 max-w-2xl leading-7 text-slate-600">
            Discover live experiences, book tickets with confidence, and keep every event in one place.
          </p>
          <Link className="mt-5 inline-flex items-center gap-2 font-semibold text-violet-700 hover:text-violet-900" to="/events">
            Explore events <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </section>
    </>
  );
}
