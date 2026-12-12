import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Button from "../components/Button.jsx";
import EmptyState from "../components/EmptyState.jsx";
import EventGrid from "../components/EventGrid.jsx";
import { listEvents } from "../services/eventService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";

const categories = ["Music", "Conference", "Sports", "Theatre", "Arts", "Technology", "Festival", "Business", "Entertainment", "Food", "Community"];
const pageSize = 20;

export default function EventsPage() {
  const [searchParams] = useSearchParams();
  const [filters, setFilters] = useState({
    search: searchParams.get("search") || "",
    venue: "",
    category: searchParams.get("category") || "",
    startDate: "",
    endDate: "",
    minPrice: "",
    maxPrice: "",
    sortBy: "date",
    order: "asc",
    page: 1,
  });
  const [events, setEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [pastEvents, setPastEvents] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const query = useMemo(() => {
    const params = {
      sortBy: filters.sortBy,
      order: filters.order,
      page: filters.page,
      limit: pageSize,
    };
    if (filters.search.trim()) params.search = filters.search.trim();
    if (filters.venue.trim()) params.venue = filters.venue.trim();
    if (filters.category) params.category = filters.category;
    if (filters.startDate) params.startDate = filters.startDate;
    if (filters.endDate) params.endDate = filters.endDate;
    if (filters.minPrice !== "") params.minPrice = Math.round(Number(filters.minPrice) * 100);
    if (filters.maxPrice !== "") params.maxPrice = Math.round(Number(filters.maxPrice) * 100);
    return params;
  }, [filters]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([
      listEvents({ ...query, section: "upcoming" }, { signal: controller.signal }),
      listEvents({ ...query, section: "past", sortBy: "date", order: "desc" }, { signal: controller.signal }),
    ])
      .then(([upcomingResult, pastResult]) => {
        if (controller.signal.aborted) return;
        setUpcomingEvents(upcomingResult.events);
        setPastEvents(pastResult.events);
        setEvents([...upcomingResult.events, ...pastResult.events]);
        setPagination({
          page: filters.page,
          total: upcomingResult.pagination.total + pastResult.pagination.total,
          totalPages: Math.ceil(
            (upcomingResult.pagination.total + pastResult.pagination.total) / pageSize
          ),
        });
      })
      .catch((requestError) => {
        if (
          !controller.signal.aborted &&
          requestError.name !== "CanceledError" &&
          requestError.name !== "AbortError"
        ) {
          setError(getApiErrorMessage(requestError, "Unable to load events."));
          setEvents([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [query]);

  const change = (key) => (event) =>
    setFilters((current) => ({ ...current, [key]: event.target.value, page: 1 }));
  const clearFilters = () =>
    setFilters({
      search: "",
      venue: "",
      category: "",
      startDate: "",
      endDate: "",
      minPrice: "",
      maxPrice: "",
      sortBy: "date",
      order: "asc",
      page: 1,
    });

  return (
    <section className="page-container py-8 sm:py-10">
      <div className="max-w-3xl">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">Find something memorable</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-950">Find your next experience</h1>
        <p className="mt-3 text-slate-600">Search upcoming events and narrow things down to what you love.</p>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="event-search">Search events</label>
            <input className="form-control" id="event-search" onChange={change("search")} placeholder="Search by event name" type="search" value={filters.search} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="venue-filter">Venue</label>
            <input className="form-control" id="venue-filter" onChange={change("venue")} placeholder="City or venue" value={filters.venue} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="category-filter">Category</label>
            <select className="form-control" id="category-filter" onChange={change("category")} value={filters.category}>
              <option value="">All categories</option>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="start-date">From</label>
            <input className="form-control" id="start-date" onChange={change("startDate")} type="date" value={filters.startDate} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="end-date">Until</label>
            <input className="form-control" id="end-date" onChange={change("endDate")} type="date" value={filters.endDate} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="min-price">Minimum price (₹)</label>
            <input className="form-control" id="min-price" min="0" onChange={change("minPrice")} step="0.01" type="number" value={filters.minPrice} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="max-price">Maximum price (₹)</label>
            <input className="form-control" id="max-price" min="0" onChange={change("maxPrice")} step="0.01" type="number" value={filters.maxPrice} />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="sort-events">Sort by</label>
            <select className="form-control" id="sort-events" onChange={change("sortBy")} value={filters.sortBy}>
              <option value="date">Date</option>
              <option value="price">Price</option>
              <option value="name">Name</option>
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700" htmlFor="sort-order">Order</label>
            <select className="form-control" id="sort-order" onChange={change("order")} value={filters.order}>
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-slate-600">{pagination.total} {pagination.total === 1 ? "event" : "events"} found</p>
        {(filters.search || filters.venue || filters.category || filters.startDate || filters.endDate || filters.minPrice || filters.maxPrice) && (
          <Button onClick={clearFilters} variant="secondary">Clear filters</Button>
        )}
      </div>

      <div className="mt-4">
        {loading ? (
          <LoadingSkeleton className="sm:grid-cols-2 lg:grid-cols-3" rows={6} />
        ) : error ? (
          <p aria-live="polite" role="alert" className="rounded-xl bg-rose-50 p-4 text-sm text-rose-800">{error}</p>
        ) : upcomingEvents.length || pastEvents.length ? (
          <div className="space-y-10">
            {upcomingEvents.length > 0 && (
              <section>
                <h2 className="mb-5 text-2xl font-bold text-slate-950">Upcoming Events</h2>
                <EventGrid events={upcomingEvents} />
              </section>
            )}
            {pastEvents.length > 0 && (
              <section>
                <h2 className="mb-5 text-2xl font-bold text-slate-950">Past Events</h2>
                <EventGrid events={pastEvents} past />
              </section>
            )}
          </div>
        ) : (
          <EmptyState title="No events match your search">Try changing your filters to see more events.</EmptyState>
        )}
      </div>

      {!loading && !error && pagination.totalPages > 1 && (
        <nav aria-label="Event pages" className="mt-8 flex items-center justify-center gap-3">
          <Button disabled={filters.page <= 1} onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))} variant="secondary">Previous</Button>
          <span aria-live="polite" className="text-sm text-slate-600">Page {filters.page} of {pagination.totalPages}</span>
          <Button disabled={filters.page >= pagination.totalPages} onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))} variant="secondary">Next</Button>
        </nav>
      )}
    </section>
  );
}
