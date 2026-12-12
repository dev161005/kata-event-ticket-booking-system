import { Menu, UserCog } from "lucide-react";
import { useState } from "react";
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-[#f7f5fb] lg:flex">
      <AdminSidebar
        open={open}
        collapsed={collapsed}
        onClose={() => setOpen(false)}
        onToggleCollapsed={() => setCollapsed((value) => !value)}
      />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex min-h-16 items-center justify-between border-b border-violet-100 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label={open ? "Close admin navigation" : "Open admin navigation"}
              aria-controls="admin-navigation-drawer"
              aria-expanded={open}
              className={`${open ? "bg-violet-700 text-white" : "border-violet-100 text-violet-800"} flex size-10 shrink-0 items-center justify-center rounded-xl border lg:hidden`}
              onClick={() => setOpen((value) => !value)}
              type="button"
            >
              <Menu aria-hidden="true" size={20} />
            </button>
            <div className="min-w-0 lg:hidden">
              <p className="truncate text-base font-bold leading-tight text-slate-950">EventBook</p>
              <p className="truncate text-xs leading-tight text-violet-700">Admin workspace</p>
            </div>
          </div>
          <div className="ml-auto flex items-center">
            <p className="hidden items-center gap-2 text-sm font-semibold text-slate-600 sm:flex">
              <UserCog aria-hidden="true" className="text-violet-700" size={22} strokeWidth={2} />
              <span>{user?.name}</span>
            </p>
            <button
              className="ml-4 rounded-xl border border-violet-100 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
              onClick={logout}
              type="button"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
