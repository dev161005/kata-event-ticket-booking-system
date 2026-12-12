import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import { getAdminUserDetails, listAdminUsers } from "../services/adminService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const openDatePicker = (event) => {
    if (typeof event.currentTarget.showPicker === "function") {
      event.currentTarget.showPicker();
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listAdminUsers({
      page: pagination.page,
      limit: pagination.limit,
      search,
      status,
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    }, { signal: controller.signal })
      .then((result) => {
        setUsers(result.users);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load users."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [pagination.page, search, status, startDate, endDate]);

  const openDetails = async (id) => {
    setSelectedId(id);
    setSelected(null);
    setDetailsLoading(true);
    try {
      setSelected(await getAdminUserDetails(id));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load user details."));
      setSelectedId(null);
    } finally {
      setDetailsLoading(false);
    }
  };

  return (
    <section className="admin-page-container">
      <div>
        <h1 className="text-3xl font-bold text-slate-950">User Management</h1>
        <p className="mt-2 text-sm text-slate-600">Registered customer accounts</p>
      </div>

      <div className="mt-7 grid gap-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm md:grid-cols-4">
        <label className="relative md:col-span-2">
          <span className="sr-only">Search users</span>
          <Search aria-hidden="true" className="absolute left-4 top-3.5 text-violet-500" size={17} />
          <input className="form-control form-control-with-icon" onChange={(event) => { setSearch(event.target.value); setPagination((value) => ({ ...value, page: 1 })); }} placeholder="Search name or email" value={search} />
        </label>
        <label>
          <span className="sr-only">User status</span>
          <select className="form-control" onChange={(event) => { setStatus(event.target.value); setPagination((value) => ({ ...value, page: 1 })); }} value={status}>
            <option value="all">All users</option>
            <option value="active">Active users</option>
            <option value="inactive">Inactive users</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className="sr-only">Joined from</span>
            <input aria-label="Joined from" className="form-control cursor-pointer" onChange={(event) => setStartDate(event.target.value)} onClick={openDatePicker} type="date" value={startDate} />
          </label>
          <label>
            <span className="sr-only">Joined to</span>
            <input aria-label="Joined to" className="form-control cursor-pointer" onChange={(event) => setEndDate(event.target.value)} onClick={openDatePicker} type="date" value={endDate} />
          </label>
        </div>
      </div>

      {error && <p aria-live="polite" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}</p>}
      {loading ? (
        <LoadingSkeleton className="mt-6" rows={5} />
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-violet-100 bg-white shadow-sm">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-violet-50/60 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-4">User</th><th className="px-5 py-4">Email</th><th className="px-5 py-4">Phone</th><th className="px-5 py-4">Bookings</th><th className="px-5 py-4">Tickets</th><th className="px-5 py-4">Spent</th><th className="px-5 py-4">Joined</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length ? users.map((user) => (
                <tr key={user.id}>
                  <td className="px-5 py-4"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-800">{user.name.slice(0, 1).toUpperCase()}</span><span className="font-semibold text-slate-900">{user.name}</span></div></td>
                  <td className="px-5 py-4 text-slate-600">{user.email}</td>
                  <td className="px-5 py-4 text-slate-500">{user.phone || "—"}</td>
                  <td className="px-5 py-4 text-slate-600">{user.totalBookings}</td>
                  <td className="px-5 py-4 text-slate-600">{user.totalTickets}</td>
                  <td className="px-5 py-4 font-semibold text-slate-900">{formatPrice(user.totalSpent)}</td>
                  <td className="px-5 py-4 text-slate-600">{formatDate(user.joinedDate, { dateStyle: "medium", timeStyle: undefined })}</td>
                  <td className="px-5 py-4"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold capitalize text-emerald-700">{user.status}</span></td>
                  <td className="px-5 py-4"><button className="font-semibold text-violet-700" onClick={() => openDetails(user.id)} type="button">View Details</button></td>
                </tr>
              )) : (
                <tr><td className="p-8 text-center text-slate-500" colSpan={9}>No users found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {pagination.totalPages > 1 && (
        <nav aria-label="Admin user pages" className="mt-6 flex items-center justify-center gap-3">
          <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm" disabled={pagination.page <= 1} onClick={() => setPagination((value) => ({ ...value, page: value.page - 1 }))} type="button">Previous</button>
          <span className="text-sm text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button className="rounded-xl border border-slate-200 px-4 py-2 text-sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination((value) => ({ ...value, page: value.page + 1 }))} type="button">Next</button>
        </nav>
      )}

      {selectedId && (
        <div className="fixed inset-0 z-[60] flex justify-end bg-slate-950/40" role="dialog" aria-modal="true" aria-label="User details">
          <aside className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-950">User Details</h2>
              <button aria-label="Close user details" className="flex size-10 items-center justify-center rounded-xl border border-slate-200" onClick={() => setSelectedId(null)} type="button"><X aria-hidden="true" size={18} /></button>
            </div>
            {detailsLoading ? <p className="mt-6 text-sm text-slate-500">Loading user details…</p> : selected && (
              <>
                <div className="mt-6 rounded-2xl border border-violet-100 p-5">
                  <p className="text-lg font-bold text-slate-950">{selected.profile.name}</p>
                  <p className="mt-1 text-sm text-slate-600">{selected.profile.email}</p>
                  <p className="mt-3 text-sm text-slate-500">Joined {formatDate(selected.profile.joinedDate, { dateStyle: "medium", timeStyle: undefined })}</p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-violet-50 p-4"><p className="text-xs text-slate-500">Bookings</p><p className="mt-1 text-xl font-bold">{selected.bookingStats.totalBookings}</p></div>
                  <div className="rounded-xl bg-violet-50 p-4"><p className="text-xs text-slate-500">Tickets</p><p className="mt-1 text-xl font-bold">{selected.bookingStats.totalTickets}</p></div>
                  <div className="rounded-xl bg-violet-50 p-4"><p className="text-xs text-slate-500">Spent</p><p className="mt-1 text-xl font-bold">{formatPrice(selected.bookingStats.totalSpent)}</p></div>
                  <div className="rounded-xl bg-violet-50 p-4"><p className="text-xs text-slate-500">Cancelled</p><p className="mt-1 text-xl font-bold">{selected.bookingStats.cancelledBookings}</p></div>
                </div>
                <h3 className="mt-7 font-bold text-slate-950">Booking History</h3>
                <div className="mt-3 space-y-3">
                  {selected.recentBookings.length ? selected.recentBookings.map((booking) => (
                    <article className="rounded-xl border border-slate-200 p-4" key={booking.id}>
                      <p className="font-semibold text-slate-900">{booking.eventName}</p>
                      <p className="mt-1 text-xs text-slate-500">{booking.bookingReference} · {booking.tickets} ticket(s)</p>
                      <p className="mt-2 text-sm text-slate-600">{formatPrice(booking.totalAmount)} · {booking.bookingStatus} / {booking.paymentStatus || "No payment"}</p>
                    </article>
                  )) : <p className="text-sm text-slate-500">No booking history.</p>}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}
