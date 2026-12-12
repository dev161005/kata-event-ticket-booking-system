import {
  ArrowRight,
  CalendarCheck,
  CreditCard,
  Drama,
  Music,
  Search,
  ShieldCheck,
  Ticket,
  Trophy,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";

const offers = [
  { title: "Concerts and Music", description: "Explore live music and concert experiences.", icon: Music },
  { title: "Conferences and Technology", description: "Discover technology, business, and conference events.", icon: UsersRound },
  { title: "Sports Events", description: "Find sporting events and match-day experiences.", icon: Trophy },
  { title: "Theatre and Arts", description: "Browse theatre, arts, and cultural events.", icon: Drama },
  { title: "Easy Online Booking", description: "Choose an event, quantity, and confirm your reservation.", icon: CalendarCheck },
  { title: "Secure Payment Experience", description: "Complete supported payments through Razorpay Test Mode.", icon: CreditCard },
];

const reasons = [
  ["Easy event discovery and filtering", Search],
  ["Simple ticket booking", Ticket],
  ["Razorpay payment integration", CreditCard],
  ["Booking management and cancellation", CalendarCheck],
  ["Email booking notifications", ShieldCheck],
];

export default function AboutPage() {
  return (
    <>
      <section className="home-hero relative overflow-hidden text-white">
        <div className="home-hero-glow home-hero-glow--left" />
        <div className="home-hero-glow home-hero-glow--right" />
        <div className="page-container relative z-10 py-16 sm:py-20 lg:py-24">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-200">About EventBook</p>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
            Discover Experiences. Create Memories.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-violet-100 sm:text-lg">
            EventBook helps people discover upcoming events and complete their ticket booking through one clear, convenient platform.
          </p>
          <Link className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-violet-600 px-5 font-bold text-white shadow-lg shadow-violet-950/30 transition hover:bg-violet-500" to="/events">
            Browse Events <ArrowRight aria-hidden="true" size="18" />
          </Link>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="page-container grid gap-8 lg:grid-cols-2">
          <article className="rounded-3xl border border-violet-100 bg-violet-50/60 p-6 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Who We Are</p>
            <h2 className="mt-3 text-3xl font-bold text-slate-950">Event discovery made approachable</h2>
            <p className="mt-4 leading-7 text-slate-600">
              EventBook is an event discovery and ticket-booking platform. Users can explore event details, check dates and venues, reserve seats, manage bookings, and receive booking communication.
            </p>
          </article>
          <article className="rounded-3xl border border-slate-200 p-6 sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Our Mission</p>
            <h2 className="mt-3 text-3xl font-bold text-slate-950">Simple, accessible, convenient</h2>
            <p className="mt-4 leading-7 text-slate-600">
              Make event discovery and ticket booking simple, accessible, and convenient for every customer.
            </p>
          </article>
        </div>
      </section>

      <section className="bg-[#f8f7fc] py-12 sm:py-16">
        <div className="page-container">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">What We Offer</p>
          <h2 className="mt-3 text-3xl font-bold text-slate-950 sm:text-4xl">Something for every interest</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map(({ title, description, icon: Icon }) => (
              <article className="rounded-2xl border border-violet-100 bg-white p-6 shadow-sm" key={title}>
                <span className="flex size-11 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                  <Icon aria-hidden="true" size={21} />
                </span>
                <h3 className="mt-5 text-lg font-bold text-slate-950">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="page-container">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">Why Choose EventBook?</p>
          <h2 className="mt-3 text-3xl font-bold text-slate-950">Built around a clearer booking journey</h2>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {reasons.map(([label, Icon]) => (
              <article className="flex items-center gap-3 rounded-2xl border border-slate-200 p-4" key={label}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <Icon aria-hidden="true" size={18} />
                </span>
                <p className="font-semibold text-slate-800">{label}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="page-container py-12 sm:py-16">
        <div className="rounded-3xl bg-[#17142f] px-6 py-10 text-center text-white sm:px-10">
          <h2 className="text-3xl font-bold">Ready for Your Next Experience?</h2>
          <Link className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-xl bg-violet-600 px-5 font-bold text-white hover:bg-violet-500" to="/events">
            Explore Events <ArrowRight aria-hidden="true" size={18} />
          </Link>
        </div>
      </section>
    </>
  );
}
