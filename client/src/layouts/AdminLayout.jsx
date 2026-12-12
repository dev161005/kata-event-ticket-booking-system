import { Menu } from "lucide-react";
import { useState } from "react";
import { Outlet } from "react-router-dom";
import AdminSidebar from "../components/AdminSidebar.jsx";
import { useAuth } from "../context/AuthContext.jsx";

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  return (
    <div className="min-h-screen bg-[#f7f5fb] lg:flex">
      <AdminSidebar open={open} onClose={() => setOpen(false)} />
      <div className="min-w-0 flex-1 lg:ml-72">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between border-b border-violet-100 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <button
            aria-label="Open admin navigation"
            className="flex size-10 items-center justify-center rounded-xl border border-violet-100 text-violet-800 lg:hidden"
            onClick={() => setOpen(true)}
            type="button"
          >
            <Menu aria-hidden="true" size={20} />
          </button>
          <p className="ml-auto text-sm font-semibold text-slate-600">{user?.name}</p>
          <button
            className="ml-4 rounded-xl border border-violet-100 px-3 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-50"
            onClick={logout}
            type="button"
          >
            Sign out
          </button>
        </header>
        <main className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
