import { useCallback, useEffect, useRef, useState } from "react";
import { listEvents } from "../services/eventService.js";
import { checkInTicket, listAdminTickets } from "../services/ticketService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate } from "../utils/format.js";

const statusStyles = {
  VALID: "bg-emerald-50 text-emerald-700",
  CHECKED_IN: "bg-amber-50 text-amber-800",
  CANCELLED: "bg-rose-50 text-rose-700",
};

function readQrCredential(value) {
  try {
    const url = new URL(value, window.location.origin);
    const params = new URLSearchParams(url.hash.slice(1));
    const ticketId = params.get("ticketId");
    const token = params.get("token");
    if (ticketId && token) return { ticketId, token };
  } catch {
    return null;
  }
  return null;
}

export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [ticketCode, setTicketCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scanBusyRef = useRef(false);

  const loadTickets = useCallback(async (signal) => {
    setLoading(true);
    setError("");
    try {
      const result = await listAdminTickets({
        eventId: eventId || undefined,
        search: search || undefined,
        status: status || undefined,
        limit: 50,
      }, { signal });
      setTickets(result.tickets);
    } catch (requestError) {
      if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
        setError(getApiErrorMessage(requestError, "Unable to load event tickets."));
      }
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [eventId, search, status]);

  useEffect(() => {
    const controller = new AbortController();
    listEvents({ page: 1, limit: 100 }, { signal: controller.signal })
      .then((result) => setEvents(result.events))
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load events."));
        }
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadTickets(controller.signal);
    return () => controller.abort();
  }, [loadTickets, refresh]);

  const submitCredential = useCallback(async (credential) => {
    setError("");
    setMessage("");
    try {
      const ticket = await checkInTicket(credential);
      setMessage(`Checked in ${ticket.ticketCode} for ${ticket.eventName}.`);
      setRefresh((value) => value + 1);
      return true;
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to validate this ticket."));
      return false;
    }
  }, []);

  useEffect(() => {
    if (!scannerOpen) return undefined;
    let active = true;
    let scanInterval;
    const startScanner = async () => {
      if (!("BarcodeDetector" in window) || !navigator.mediaDevices?.getUserMedia) {
        setError("QR scanning is not supported by this browser. Enter the ticket code manually.");
        setScannerOpen(false);
        return;
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (!active) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        scanInterval = window.setInterval(async () => {
          if (scanBusyRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (!codes.length) return;
            scanBusyRef.current = true;
            const credential = readQrCredential(codes[0].rawValue);
            if (!credential) {
              setError("This QR code is not an EventBook ticket.");
              scanBusyRef.current = false;
              return;
            }
            setScannerOpen(false);
            await submitCredential(credential);
          } catch (scanError) {
            if (active) setError(getApiErrorMessage(scanError, "Unable to scan this QR code."));
          } finally {
            scanBusyRef.current = false;
          }
        }, 600);
      } catch (cameraError) {
        setError(getApiErrorMessage(cameraError, "Unable to access the camera."));
        setScannerOpen(false);
      }
    };
    startScanner();
    return () => {
      active = false;
      if (scanInterval) window.clearInterval(scanInterval);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      scanBusyRef.current = false;
    };
  }, [scannerOpen, submitCredential]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const ticketId = params.get("ticketId");
    const token = params.get("token");
    if (!ticketId || !token) return;
    window.history.replaceState(null, "", window.location.pathname);
    submitCredential({ ticketId, token });
  }, [submitCredential]);

  const submitManualCode = async (event) => {
    event.preventDefault();
    const code = ticketCode.trim();
    if (!code) return;
    if (await submitCredential({ ticketCode: code })) setTicketCode("");
  };

  return (
    <section className="admin-page-container">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-violet-700">Event operations</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">Ticket management</h1>
          <p className="mt-2 text-sm text-slate-600">Search individual tickets, scan QR codes, or check in by ticket code.</p>
        </div>
        <button className="min-h-11 rounded-xl bg-violet-700 px-4 font-semibold text-white hover:bg-violet-800" onClick={() => { setError(""); setScannerOpen(true); }} type="button">
          Scan QR code
        </button>
      </div>
      {scannerOpen && (
        <div className="mt-5 rounded-2xl border border-violet-200 bg-white p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900">Scan an EventBook ticket</h2>
            <button className="text-sm font-semibold text-violet-700" onClick={() => setScannerOpen(false)} type="button">Close scanner</button>
          </div>
          <video aria-label="Ticket QR scanner" className="mt-3 max-h-80 w-full rounded-xl bg-slate-950 object-contain" muted playsInline ref={videoRef} />
        </div>
      )}
      <form className="mt-6 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_1.2fr_0.8fr_auto]" onSubmit={submitManualCode}>
        <label className="sr-only" htmlFor="admin-ticket-event">Filter by event</label>
        <select className="form-control" id="admin-ticket-event" onChange={(input) => setEventId(input.target.value)} value={eventId}>
          <option value="">All events</option>
          {events.map((event) => <option key={event.id} value={event.id}>{event.name}</option>)}
        </select>
        <label className="sr-only" htmlFor="admin-ticket-search">Search ticket code</label>
        <input className="form-control" id="admin-ticket-search" onChange={(input) => setSearch(input.target.value)} placeholder="Search ticket code" value={search} />
        <label className="sr-only" htmlFor="admin-ticket-status">Filter by status</label>
        <select className="form-control" id="admin-ticket-status" onChange={(input) => setStatus(input.target.value)} value={status}>
          <option value="">All statuses</option>
          <option value="VALID">Valid</option>
          <option value="CHECKED_IN">Checked in</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <input
          aria-label="Manual ticket code check-in"
          className="form-control"
          onChange={(input) => setTicketCode(input.target.value)}
          placeholder="Ticket code"
          value={ticketCode}
        />
        <button className="min-h-11 rounded-xl bg-violet-700 px-4 font-semibold text-white hover:bg-violet-800 sm:col-span-4" type="submit">Validate and check in</button>
      </form>
      {message && <p aria-live="polite" className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800" role="status">{message}</p>}
      {error && <p aria-live="polite" className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
      <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {loading ? (
          <p aria-live="polite" className="p-8 text-center text-slate-600">Loading tickets…</p>
        ) : tickets.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr><th className="px-5 py-3">Ticket</th><th className="px-5 py-3">Event</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Check-in</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((ticket) => (
                  <tr key={ticket.ticketId}>
                    <td className="px-5 py-4 font-mono font-semibold text-slate-900">{ticket.ticketCode}<p className="mt-1 font-sans text-xs font-normal text-slate-500">{ticket.bookingId}</p></td>
                    <td className="px-5 py-4 text-slate-700">{ticket.event?.name || "Event unavailable"}<p className="mt-1 text-xs text-slate-500">{ticket.event?.eventDate ? formatDate(ticket.event.eventDate) : "Date unavailable"} · {ticket.event?.venue || "Venue unavailable"}</p></td>
                    <td className="px-5 py-4 text-slate-700">{ticket.customerName}</td>
                    <td className="px-5 py-4"><span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyles[ticket.status] || "bg-slate-100 text-slate-700"}`}>{ticket.status.replace("_", " ")}</span></td>
                    <td className="px-5 py-4 text-slate-600">{ticket.checkedInAt ? formatDate(ticket.checkedInAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-slate-600">No tickets match these filters.</p>
        )}
      </div>
    </section>
  );
}
