import { CalendarPlus, Gauge, Menu, TicketPlus, CalendarCog, MessageSquareText, UsersRound, ReceiptText, TicketCheck, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";

const links = [
  { label: "Dashboard", to: "/admin", icon: Gauge, exact: true },
  { label: "Manage Events", to: "/admin/events", icon: CalendarCog, exact: true },
  { label: "Add New Event", to: "/admin/events/new", icon: CalendarPlus, exact: true },
  { label: "Seat Management", to: "/admin/seats", icon: TicketPlus, exact: true },
  { label: "Bookings", to: "/admin/bookings", icon: ReceiptText, exact: true },
  { label: "Tickets", to: "/admin/tickets", icon: TicketCheck, exact: true },
  { label: "Users", to: "/admin/users", icon: UsersRound, exact: true },
  { label: "Contact Messages", to: "/admin/contact-messages", icon: MessageSquareText, exact: true },
];

export default function AdminSidebar({ open, collapsed, onClose, onToggleCollapsed }) {
  const location = useLocation();
  return (
    <>
      {open && (
        <button
          aria-label="Close admin navigation overlay"
          className="fixed inset-x-0 bottom-0 top-16 z-40 bg-slate-950/50 lg:hidden"
          onClick={onClose}
          type="button"
        />
      )}
      <aside
        id="admin-navigation-drawer"
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed bottom-0 left-0 top-16 z-50 flex w-72 flex-col overflow-y-auto bg-[#17142f] px-5 py-6 text-white transition-[width,transform,padding] duration-200 lg:bottom-0 lg:left-0 lg:top-0 lg:z-30 lg:h-screen lg:translate-x-0 ${collapsed ? "lg:w-20 lg:px-2" : "lg:w-72 lg:px-5"}`}
      >
        <div className="flex items-center justify-between">
          <button
            aria-label={collapsed ? "Expand admin sidebar" : "Collapse admin sidebar"}
            aria-controls="admin-navigation-drawer"
            aria-expanded={!collapsed}
            className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white shadow-lg shadow-violet-950/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 lg:flex"
            onClick={onToggleCollapsed}
            type="button"
          >
            <Menu aria-hidden="true" size={20} />
          </button>
          <Link
            aria-label="EventBook admin home"
            className={`${collapsed ? "lg:hidden" : ""} ml-3 flex min-w-0 items-center gap-3`}
            to="/admin"
          >
            <span className="min-w-0">
              <span className="block text-lg font-bold">EventBook</span>
              <span className="block text-xs text-violet-200">Admin workspace</span>
            </span>
          </Link>
          <button aria-label="Close admin drawer" className="ml-auto flex size-10 items-center justify-center rounded-xl text-violet-100 lg:hidden" onClick={onClose} type="button">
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
                aria-label={collapsed ? label : undefined}
                aria-current={active ? "page" : undefined}
                className={`${active ? "bg-violet-600 text-white shadow-lg shadow-violet-950/20" : "text-violet-100 hover:bg-white/10"} flex min-h-12 items-center gap-3 rounded-xl ${collapsed ? "lg:justify-center lg:px-0" : "px-4"} text-sm font-semibold`}
                key={to}
                onClick={onClose}
                to={to}
                title={collapsed ? label : undefined}
              >
                <Icon aria-hidden="true" size={19} />
                <span className={collapsed ? "lg:hidden" : ""}>{label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}
