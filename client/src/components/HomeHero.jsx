import {
  ChevronLeft,
  ChevronRight,
  Drama,
  Ellipsis,
  Music2,
  Search,
  Star,
  Trophy,
  UsersRound,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const slides = [
  {
    src: "/images/homepage/hero-concert.webp",
    alt: "Audience watching a live concert beneath stage lights",
  },
  {
    src: "/images/homepage/festival-crowd.webp",
    alt: "Crowd gathered for an outdoor music festival",
  },
  {
    src: "/images/homepage/live-music.webp",
    alt: "Live music performance in a packed venue",
  },
];

const categories = [
  { label: "Concerts", category: "Music", icon: Music2 },
  { label: "Conferences", category: "Technology", icon: UsersRound },
  { label: "Sports", category: "Sports", icon: Trophy },
  { label: "Theatre", category: "Theatre", icon: Drama },
  { label: "Arts", category: "Arts", icon: Star },
  { label: "More", category: "", icon: Ellipsis },
];

export default function HomeHero() {
  const [slide, setSlide] = useState(0);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();

  const changeSlide = (direction) => {
    setSlide((current) => (current + direction + slides.length) % slides.length);
  };

  const submitSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    navigate(query ? `/events?search=${encodeURIComponent(query)}` : "/events");
  };

  return (
    <section className="home-hero relative overflow-hidden text-white">
      <div aria-hidden="true" className="home-hero-glow home-hero-glow--left" />
      <div aria-hidden="true" className="home-hero-glow home-hero-glow--right" />
      <div className="page-container home-hero-content relative z-10 grid items-center gap-10 py-12 sm:py-16 lg:min-h-[590px] lg:grid-cols-[1.05fr_0.95fr] lg:gap-12 lg:py-14">
        <div className="min-w-0">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-300/30 bg-white/10 px-4 py-2 text-sm font-semibold text-violet-100">
            <Music2 aria-hidden="true" size={16} />
            Find your next live experience
          </p>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl xl:text-7xl">
            Discover &amp; Book
            <span className="mt-2 block text-violet-300">Amazing Events</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-violet-100 sm:text-lg sm:leading-8">
            Concerts, Conferences, Sports &amp; More — All in One Place
          </p>

          <form
            aria-label="Search events"
            className="mt-7 flex max-w-2xl flex-col gap-2 rounded-2xl bg-white p-2 shadow-xl shadow-black/20 sm:flex-row sm:items-center"
            onSubmit={submitSearch}
          >
            <label className="relative flex min-w-0 flex-1 items-center">
              <Search aria-hidden="true" className="absolute left-3.5 text-violet-500" size={19} />
              <span className="sr-only">Search events by name or venue</span>
              <input
                className="min-h-12 w-full min-w-0 rounded-xl border-0 bg-transparent py-3 pl-11 pr-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-violet-500"
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search events by name, venue..."
                type="search"
                value={search}
              />
            </label>
            <button
              className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-violet-700 px-6 text-sm font-bold text-white transition hover:bg-violet-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-700"
              type="submit"
            >
              <Search aria-hidden="true" size={17} />
              Search events
            </button>
          </form>

          <nav aria-label="Browse event categories" className="mt-8 -mx-1 flex gap-3 overflow-x-auto px-1 pb-2 sm:gap-5 lg:gap-6">
            {categories.map(({ label, category, icon: Icon }) => (
              <Link
                className="group flex min-w-[4.25rem] shrink-0 flex-col items-center gap-2 text-center text-xs font-medium text-violet-100 transition hover:text-white sm:min-w-[4.5rem] sm:text-sm"
                to={category ? `/events?category=${encodeURIComponent(category)}` : "/events"}
                key={label}
              >
                <span className="flex size-12 items-center justify-center rounded-full border border-violet-200/30 bg-white/10 text-violet-100 transition group-hover:border-violet-200 group-hover:bg-violet-500 group-hover:text-white sm:size-14">
                  <Icon aria-hidden="true" size={21} />
                </span>
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="relative mx-auto w-full max-w-2xl lg:ml-auto">
          <div className="home-hero-image-frame relative aspect-[1.16] overflow-hidden rounded-[1.75rem] border border-white/15 bg-slate-900 shadow-2xl shadow-black/40 sm:aspect-[1.25]">
            <img
              alt={slides[slide].alt}
              className="absolute inset-0 size-full object-cover transition-opacity duration-500"
              fetchPriority="high"
              src={slides[slide].src}
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-[#14102f]/30 via-[#14102f]/10 to-transparent" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#100d24]/70 via-transparent to-[#221044]/10" />
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-7">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-violet-200">Live the moment</p>
                <p className="mt-1 text-xl font-bold text-white sm:text-2xl">Your next night out starts here</p>
              </div>
              <div aria-label="Hero image controls" className="flex shrink-0 items-center gap-2">
                <button
                  aria-label="Previous hero image"
                  className="flex size-9 items-center justify-center rounded-full border border-white/40 bg-black/25 text-white backdrop-blur transition hover:bg-violet-700"
                  onClick={() => changeSlide(-1)}
                  type="button"
                >
                  <ChevronLeft aria-hidden="true" size={19} />
                </button>
                <button
                  aria-label="Next hero image"
                  className="flex size-9 items-center justify-center rounded-full border border-white/40 bg-black/25 text-white backdrop-blur transition hover:bg-violet-700"
                  onClick={() => changeSlide(1)}
                  type="button"
                >
                  <ChevronRight aria-hidden="true" size={19} />
                </button>
              </div>
            </div>
            <div aria-label="Choose hero image" className="absolute bottom-5 left-5 flex items-center gap-1.5 sm:bottom-7 sm:left-7">
              {slides.map((item, index) => (
                <button
                  aria-label={`Show slide ${index + 1}`}
                  aria-pressed={slide === index}
                  className={`h-2 rounded-full transition-all ${slide === index ? "w-7 bg-white" : "w-2 bg-white/60 hover:bg-white"}`}
                  key={item.src}
                  onClick={() => setSlide(index)}
                  type="button"
                />
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="absolute -bottom-5 -right-4 -z-10 size-28 rounded-full bg-violet-500/25 blur-2xl sm:-right-8" />
        </div>
      </div>
      <svg aria-hidden="true" className="home-hero-wave absolute bottom-0 left-0 z-10 block w-full" preserveAspectRatio="none" viewBox="0 0 1440 86">
        <path d="M0 40C240 78 450 78 720 50C1000 21 1220 17 1440 45V86H0V40Z" fill="#f8f7fc" />
      </svg>
    </section>
  );
}
