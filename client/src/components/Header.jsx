import { ArrowRight, Ticket } from "lucide-react";
import { Link } from "react-router-dom";

export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-10">
        <Link
          aria-label="EventBook home"
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-950"
          to="/"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Ticket aria-hidden="true" size={19} />
          </span>
          EventBook
        </Link>

        <nav aria-label="Main navigation" className="flex items-center gap-6 text-sm font-medium">
          <Link className="text-slate-700 transition hover:text-brand-700" to="/">
            Home
          </Link>
          <a className="text-slate-700 transition hover:text-brand-700" href="#about">
            About
          </a>
        </nav>

        <a
          className="hidden items-center gap-2 rounded-full bg-brand-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800 sm:inline-flex"
          href="#about"
        >
          Discover EventBook
          <ArrowRight aria-hidden="true" size={16} />
        </a>
      </div>
    </header>
  );
}
