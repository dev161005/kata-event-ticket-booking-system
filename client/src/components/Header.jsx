import { LogOut, Menu, Search, Ticket, UserRound, X } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Button from "./Button.jsx";

export default function Header() {
  const { user, loading, logout } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);

  const navigationLink = (label, to, active = false) => (
    <Link
      aria-current={active ? "page" : undefined}
      className={`home-nav-link ${active ? "home-nav-link--active" : ""}`}
      onClick={() => setOpen(false)}
      to={to}
    >
      {label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-violet-100 bg-white/95 backdrop-blur">
      <div className="page-container relative flex min-h-[76px] items-center justify-between gap-3 py-3 lg:min-h-[82px]">
        <Link
          aria-label="EventBook home"
          className="flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight text-slate-950 sm:text-xl"
          onClick={() => setOpen(false)}
          to="/"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-violet-700 text-white shadow-md shadow-violet-900/20">
            <Ticket aria-hidden="true" size={22} />
          </span>
          EventBook
        </Link>

        <nav
          aria-label="Main navigation"
          className={`${open ? "flex" : "hidden lg:flex"} absolute left-0 right-0 top-full z-50 order-3 flex-col gap-1 rounded-2xl border border-violet-100 bg-white p-3 shadow-xl shadow-violet-950/10 lg:static lg:order-none lg:w-auto lg:flex-row lg:items-center lg:gap-7 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          {navigationLink("Home", "/", pathname === "/")}
          {navigationLink("Events", "/events", pathname.startsWith("/events"))}
          {!loading && user && navigationLink("My Bookings", "/my-bookings", pathname.startsWith("/my-bookings") || pathname.startsWith("/bookings"))}
          {!loading && user?.role === "admin" && navigationLink("Admin", "/admin", pathname.startsWith("/admin"))}
          {navigationLink("About", "/about", pathname === "/about")}
          {navigationLink("Contact", "/contact", pathname === "/contact")}
          <div className="mt-2 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 lg:hidden">
            {!loading && user ? (
              <>
                <span className="col-span-2 flex items-center gap-2 px-2 py-1 text-sm font-medium text-slate-700">
                  <UserRound aria-hidden="true" size={17} />
                  {user.name}
                </span>
                <button aria-label="Sign out" className="col-span-2 flex min-h-11 items-center justify-center rounded-xl border border-slate-200 text-rose-600 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600" onClick={logout} title="Sign out" type="button">
                  <LogOut aria-hidden="true" size={18} />
                </button>
              </>
            ) : loading ? (
              <span className="col-span-2 px-2 py-2 text-sm text-slate-500">Checking session…</span>
            ) : (
              <>
                <Link className="flex min-h-11 items-center justify-center rounded-xl border border-violet-200 font-semibold text-violet-800" onClick={() => setOpen(false)} to="/login">
                  Login
                </Link>
                <Link className="flex min-h-11 items-center justify-center rounded-xl bg-violet-700 font-semibold text-white" onClick={() => setOpen(false)} to="/register">
                  Register
                </Link>
              </>
            )}
          </div>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
          <Link
            aria-label="Search events"
            className="flex size-10 items-center justify-center rounded-full text-slate-700 transition hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-700"
            to="/events"
          >
            <Search aria-hidden="true" size={20} />
          </Link>
          <div className="hidden items-center gap-2 lg:flex">
            {!loading && user ? (
              <>
                <span className="flex max-w-40 items-center gap-2 truncate text-sm font-medium text-slate-700">
                  <UserRound aria-hidden="true" className="shrink-0" size={17} />
                  <span className="truncate">{user.name}</span>
                </span>
                <button aria-label="Sign out" className="flex size-10 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600" onClick={logout} title="Sign out" type="button">
                  <LogOut aria-hidden="true" size={18} />
                </button>
              </>
            ) : loading ? (
              <span aria-live="polite" className="text-sm text-slate-500">Checking session…</span>
            ) : (
              <>
                <Link className="inline-flex min-h-10 items-center rounded-xl border border-violet-700 px-4 text-sm font-semibold text-violet-800 transition hover:bg-violet-50" to="/login">
                  Login
                </Link>
                <Link className="inline-flex min-h-10 items-center rounded-xl bg-violet-700 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-800" to="/register">
                  Register
                </Link>
              </>
            )}
          </div>
          <button
            aria-expanded={open}
            aria-label={open ? "Close navigation" : "Open navigation"}
            className="flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 lg:hidden"
            onClick={() => setOpen((value) => !value)}
            type="button"
          >
            {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
        </div>
      </div>
    </header>
  );
}
