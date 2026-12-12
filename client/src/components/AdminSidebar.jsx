import { CalendarPlus, Gauge, Menu, TicketPlus, CalendarCog, MessageSquareText, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const links = [
  { label: "Dashboard", to: "/admin", icon: Gauge, exact: true },
  { label: "Manage Events", to: "/admin/events", icon: CalendarCog },
  { label: "Add New Event", to: "/admin/events/new", icon: CalendarPlus },
  { label: "Seat Management", to: "/admin/seats", icon: TicketPlus },
  { label: "Support Messages", to: "/admin/contact-messages", icon: MessageSquareText },
];

export default function AdminSidebar({ open, onClose }) {
  const location = useLocation();
  return (
    <>
      {open && (
        <button
          aria-label="Close admin navigation overlay"
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={onClose}
          type="button"
        />
      )}
      <aside
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-50 flex w-72 flex-col overflow-y-auto bg-[#17142f] px-5 py-6 text-white transition-transform lg:fixed lg:h-screen lg:translate-x-0`}
      >
        <div className="flex items-center justify-between">
          <Link aria-label="EventBook admin home" className="flex items-center gap-3" to="/admin">
            <span className="flex size-10 items-center justify-center rounded-xl bg-violet-500">
              <Menu aria-hidden="true" size={20} />
            </span>
            <span>
              <span className="block text-lg font-bold">EventBook</span>
              <span className="block text-xs text-violet-200">Admin workspace</span>
            </span>
          </Link>
          <button aria-label="Close admin navigation" className="flex size-10 items-center justify-center rounded-xl text-violet-100 lg:hidden" onClick={onClose} type="button">
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <nav aria-label="Admin navigation" className="mt-10 space-y-2">
          {links.map(({ label, to, icon: Icon, exact }) => {
            const active = exact
              ? location.pathname === to
              : location.pathname.startsWith(to);
            return (
              <Link
                className={`${active ? "bg-violet-600 text-white shadow-lg shadow-violet-950/20" : "text-violet-100 hover:bg-white/10"} flex min-h-12 items-center gap-3 rounded-xl px-4 text-sm font-semibold`}
                key={to}
                onClick={onClose}
                to={to}
              >
                <Icon aria-hidden="true" size={19} />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
