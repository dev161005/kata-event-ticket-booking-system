import {
  ArrowUpRight,
  Facebook,
  Heart,
  Instagram,
  Linkedin,
  Ticket,
  Twitter,
  Youtube,
} from "lucide-react";
import { Link } from "react-router-dom";

const quickLinks = [
  ["Home", "/"],
  ["Events", "/events"],
  ["My Bookings", "/my-bookings"],
  ["About", "/#about"],
  ["Contact", "/#contact"],
];

const supportLinks = [
  ["Browse events", "/events"],
  ["Manage bookings", "/my-bookings"],
  ["Contact us", "/#contact"],
];

const socialChannels = [
  ["Facebook", Facebook],
  ["X", Twitter],
  ["Instagram", Instagram],
  ["YouTube", Youtube],
  ["LinkedIn", Linkedin],
];

export default function Footer() {
  return (
    <footer className="mt-12 bg-[#111027] text-violet-100 sm:mt-16">
      <div className="page-container grid gap-10 py-12 sm:grid-cols-2 sm:py-14 lg:grid-cols-[1.25fr_0.85fr_0.9fr_1.35fr] lg:gap-8 lg:py-16">
        <div>
          <Link aria-label="EventBook home" className="inline-flex items-center gap-3 text-xl font-extrabold text-white" to="/">
            <span className="flex size-11 items-center justify-center rounded-xl bg-violet-600 text-white">
              <Ticket aria-hidden="true" size={23} />
            </span>
            EventBook
          </Link>
          <p className="mt-4 text-sm font-medium text-violet-200">Book. Attend. Enjoy.</p>
          <p className="mt-3 max-w-xs text-sm leading-6 text-slate-400">
            Find the experiences, people, and moments worth looking forward to.
          </p>
        </div>

        <nav aria-label="Quick links">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white">Quick Links</h2>
          <ul className="mt-4 space-y-3">
            {quickLinks.map(([label, to]) => (
              <li key={label}>
                <Link className="text-sm text-slate-400 transition hover:text-white" to={to}>{label}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Support">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white">Support</h2>
          <ul className="mt-4 space-y-3">
            {supportLinks.map(([label, to]) => (
              <li key={label}>
                <Link className="inline-flex items-center gap-1 text-sm text-slate-400 transition hover:text-white" to={to}>
                  {label} <ArrowUpRight aria-hidden="true" size={13} />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div id="contact">
          <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-white">Follow Us</h2>
          <div aria-label="Social media" className="mt-4 flex gap-2">
            {socialChannels.map(([label, Icon]) => (
              <span
                aria-label={label}
                className="flex size-9 items-center justify-center rounded-full border border-white/10 bg-white/5 text-violet-100"
                key={label}
                role="img"
              >
                <Icon aria-hidden="true" size={17} />
              </span>
            ))}
          </div>
          <h2 className="mt-7 text-base font-bold text-white">Subscribe to our newsletter</h2>
          <p className="mt-1 text-sm text-slate-400">Get the latest events and updates.</p>
          <form aria-label="Newsletter sign up" className="mt-3 flex max-w-md gap-2">
            <label className="sr-only" htmlFor="newsletter-email">Email address</label>
            <input
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white placeholder:text-slate-500 disabled:cursor-not-allowed"
              disabled
              id="newsletter-email"
              placeholder="Email address"
              type="email"
            />
            <button
              className="min-h-11 rounded-lg bg-violet-700 px-3 text-sm font-semibold text-white opacity-60"
              disabled
              type="button"
            >
              Subscribe
            </button>
          </form>
          <p className="mt-2 text-xs text-slate-500">Newsletter sign-up is not available yet.</p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="page-container flex flex-col gap-3 py-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:text-sm">
          <p>© 2025 EventBook. All rights reserved.</p>
          <p className="inline-flex items-center gap-1.5">
            Making Events More Accessible
            <Heart aria-label="with love" className="text-violet-400" fill="currentColor" size={14} />
          </p>
        </div>
      </div>
    </footer>
  );
}
