import { Eye, Search } from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../components/Button.jsx";
import EmptyState from "../components/EmptyState.jsx";
import LoadingSkeleton from "../components/LoadingSkeleton.jsx";
import ToastNotification from "../components/ToastNotification.jsx";
import {
  getContactMessage,
  listContactMessages,
  updateContactMessageStatus,
} from "../services/contactService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

const subjects = [
  "",
  "General Inquiry",
  "Booking Issue",
  "Payment Issue",
  "Ticket / QR Code Issue",
  "Cancellation Request",
  "Event Information",
  "Other",
];

const statuses = ["NEW", "IN_PROGRESS", "RESOLVED"];

export default function AdminContactMessagesPage() {
  const [messages, setMessages] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [subject, setSubject] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selected, setSelected] = useState(null);
  const [selectedLoading, setSelectedLoading] = useState(false);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listContactMessages({ page, limit: 20, search, status, subject })
      .then((result) => {
        setMessages(result.messages);
        setPagination(result.pagination);
      })
      .catch((requestError) => {
        setError(getApiErrorMessage(requestError, "Unable to load support messages."));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, search, status, subject]);

  const openDetails = async (id) => {
    setSelectedLoading(true);
    setError("");
    try {
      const result = await getContactMessage(id);
      setSelected(result.message);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to load message details."));
    } finally {
      setSelectedLoading(false);
    }
  };

  const updateStatus = async (nextStatus) => {
    if (!selected) return;
    setUpdating(true);
    setError("");
    try {
      const result = await updateContactMessageStatus(selected._id || selected.id, nextStatus);
      setSelected(result.message);
      setMessages((current) =>
        current.map((item) =>
          (item._id || item.id) === (result.message._id || result.message.id)
            ? { ...item, status: result.message.status }
            : item
        )
      );
      setNotice("Support message status updated.");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to update message status."));
    } finally {
      setUpdating(false);
    }
  };

  return (
    <section className="admin-page-container">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Customer support</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-950">Contact messages</h1>
      </div>

      <div className="mt-7 grid gap-3 rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:grid-cols-3">
        <label className="relative">
          <span className="sr-only">Search contact messages</span>
          <Search aria-hidden="true" className="absolute left-3 top-3.5 text-violet-500" size={17} />
          <input className="form-control pl-10" onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Name, email, or reference" value={search} />
        </label>
        <label>
          <span className="sr-only">Status</span>
          <select className="form-control" onChange={(event) => { setStatus(event.target.value); setPage(1); }} value={status}>
            <option value="">All statuses</option>
            {statuses.map((item) => <option key={item} value={item}>{item.replace("_", " ")}</option>)}
          </select>
        </label>
        <label>
          <span className="sr-only">Subject</span>
          <select className="form-control" onChange={(event) => { setSubject(event.target.value); setPage(1); }} value={subject}>
            <option value="">All subjects</option>
            {subjects.filter(Boolean).map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
      </div>

      {error && <p aria-live="polite" className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700" role="alert">{error}</p>}
      {loading || selectedLoading ? (
        <LoadingSkeleton className="mt-6" rows={5} />
      ) : !messages.length ? (
        <div className="mt-6"><EmptyState title="No support messages">Try changing the search or filters.</EmptyState></div>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-violet-100 bg-white shadow-sm">
          <table className="w-full min-w-245 text-left text-sm">
            <thead className="bg-violet-50/70 text-xs uppercase tracking-wide text-violet-900">
              <tr><th className="px-5 py-4">Reference</th><th className="px-5 py-4">Customer</th><th className="px-5 py-4">Subject</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Email</th><th className="px-5 py-4">Submitted</th><th className="px-5 py-4">Actions</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {messages.map((message) => (
                <tr key={message._id || message.id}>
                  <td className="px-5 py-4 font-mono text-xs text-slate-700">{message.referenceNumber}</td>
                  <td className="px-5 py-4"><p className="font-semibold text-slate-900">{message.name}</p><p className="mt-1 text-xs text-slate-500">{message.email}</p></td>
                  <td className="px-5 py-4 text-slate-600">{message.subject}</td>
                  <td className="px-5 py-4"><span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-800">{message.status.replace("_", " ")}</span></td>
                  <td className="px-5 py-4 text-xs text-slate-600">{message.emailStatus || "PENDING"}</td>
                  <td className="px-5 py-4 text-slate-600">{new Date(message.createdAt).toLocaleString()}</td>
                  <td className="px-5 py-4"><button aria-label={`View ${message.referenceNumber}`} className="text-violet-700" onClick={() => openDetails(message._id || message.id)} type="button"><Eye aria-hidden="true" size={18} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && pagination.totalPages > 1 && (
        <nav aria-label="Contact message pages" className="mt-6 flex justify-center gap-3">
          <Button disabled={page <= 1} onClick={() => setPage((value) => value - 1)} variant="secondary">Previous</Button>
          <span className="flex items-center text-sm text-slate-600">Page {page} of {pagination.totalPages}</span>
          <Button disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} variant="secondary">Next</Button>
        </nav>
      )}

      {selected && (
        <section aria-label="Contact message details" className="mt-6 rounded-2xl border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-violet-700">{selected.referenceNumber}</p>
              <h2 className="mt-2 text-xl font-bold text-slate-950">{selected.subject}</h2>
              <p className="mt-2 text-sm text-slate-600">{selected.name} · {selected.email}</p>
              {selected.bookingReference && <p className="mt-1 text-sm text-slate-600">Booking reference: {selected.bookingReference}</p>}
            </div>
            <button className="self-start text-sm font-semibold text-slate-500" onClick={() => setSelected(null)} type="button">Close</button>
          </div>
          <p className="mt-5 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">{selected.message}</p>
          <label className="mt-5 block max-w-xs">
            <span className="text-sm font-semibold text-slate-800">Support status</span>
            <select className="form-control mt-2" disabled={updating} onChange={(event) => updateStatus(event.target.value)} value={selected.status}>
              {statuses.map((item) => <option key={item} value={item}>{item.replace("_", " ")}</option>)}
            </select>
          </label>
        </section>
      )}
      <ToastNotification message={notice} onClose={() => setNotice("")} />
    </section>
  );
}
