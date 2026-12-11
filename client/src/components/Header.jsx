import { LogOut, Ticket } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import Button from "./Button.jsx";

export default function Header() {
  const { user, loading, logout } = useAuth();

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex min-h-18 max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 sm:px-8 lg:px-10">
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

        <nav
          aria-label="Main navigation"
          className="order-3 flex w-full gap-5 overflow-x-auto whitespace-nowrap pb-1 text-sm font-medium sm:order-none sm:w-auto sm:pb-0"
        >
          <Link className="text-slate-700 hover:text-brand-700" to="/">Home</Link>
          <Link className="text-slate-700 hover:text-brand-700" to="/events">Browse events</Link>
          {!loading && user && (
            <Link className="text-slate-700 hover:text-brand-700" to="/my-bookings">
              My bookings
            </Link>
          )}
          {!loading && user?.role === "admin" && (
            <Link className="text-slate-700 hover:text-brand-700" to="/admin">
              Admin
            </Link>
          )}
          <Link className="text-slate-700 hover:text-brand-700" to="/#about">
            About
          </Link>
        </nav>

        {loading ? (
          <span aria-live="polite" className="text-sm text-slate-500">Checking session…</span>
        ) : user ? (
          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-medium text-slate-600 md:inline">{user.name}</span>
            <Button className="min-h-10 px-3" onClick={logout} variant="secondary">
              <LogOut aria-hidden="true" size={15} />
              <span className="sr-only sm:not-sr-only">Sign out</span>
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50" to="/login">
              Sign in
            </Link>
            <Link className="rounded-xl bg-brand-700 px-3 py-2.5 text-sm font-semibold text-white hover:bg-brand-800 sm:px-4" to="/register">
              Join free
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
