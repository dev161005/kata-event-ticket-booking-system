import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import EventImage from "../components/EventImage.jsx";
import { listBookingTickets, downloadTicketPdf } from "../services/ticketService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate } from "../utils/format.js";

const statusStyles = {
  VALID: "bg-emerald-50 text-emerald-700",
  CHECKED_IN: "bg-amber-50 text-amber-800",
  CANCELLED: "bg-rose-50 text-rose-700",
};

export default function MyTicketsPage() {
  const { bookingId, ticketId } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    listBookingTickets(bookingId, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.name !== "AbortError") {
          setError(getApiErrorMessage(requestError, "Unable to load your tickets."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [bookingId]);

  const download = async (ticket) => {
    setDownloading(ticket.ticketId);
    setError("");
    try {
      const file = await downloadTicketPdf(ticket.ticketId);
      const url = window.URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `EventBook-${ticket.ticketCode}.pdf`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, "Unable to download this ticket."));
    } finally {
      setDownloading("");
    }
  };
  const visibleTickets = ticketId
    ? result?.tickets.filter((ticket) => ticket.ticketId === ticketId) || []
    : result?.tickets || [];

  if (loading) {
    return <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">Loading your tickets…</p>;
  }
  if (error && !result) {
    return <section className="page-container page-container--narrow py-12"><p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">{error}</p></section>;
  }
  if (!result) return null;

  return (
    <section className="page-container page-container--medium py-8 sm:py-10">
      <Link className="text-sm font-semibold text-brand-700 hover:text-brand-800" to={ticketId ? `/my-tickets/${bookingId}` : `/bookings/${bookingId}`}>
        {ticketId ? "← Back to all tickets" : "← Back to booking details"}
      </Link>
      <div className="mt-5">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">Your account</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{ticketId ? "Ticket details" : "My tickets"}</h1>
        <p className="mt-2 text-sm text-slate-600">
          {ticketId ? "This ticket has its own entry code and QR credential." : "Each ticket has its own entry code and QR credential."}
        </p>
      </div>
      {error && <p aria-live="polite" className="mt-5 rounded-xl bg-rose-50 p-3 text-sm text-rose-800" role="alert">{error}</p>}
      <div className="mt-7 grid gap-5">
        {visibleTickets.map((ticket) => (
          <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" id={`ticket-${ticket.ticketId}`} key={ticket.ticketId}>
            <div className="grid gap-5 p-5 sm:grid-cols-[12rem_1fr_auto] sm:items-center sm:p-6">
              <EventImage
                aspectClassName="aspect-[16/10]"
                className="rounded-xl border border-slate-200"
                event={{
                  name: ticket.event.name,
                  category: "Event",
                  imageUrl: ticket.event.imageUrl,
                  imageAlt: ticket.event.imageAlt,
                }}
              />
              <div>
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-bold text-slate-950">{ticket.event.name}</h2>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyles[ticket.status] || "bg-slate-100 text-slate-700"}`}>
                    {ticket.status.replace("_", " ")}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-600">{formatDate(ticket.event.eventDate)} · {ticket.event.venue}</p>
                <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-slate-500">Ticket code</dt><dd className="font-mono font-bold text-slate-900">{ticket.ticketCode}</dd></div>
                  <div><dt className="text-slate-500">Booking reference</dt><dd className="font-mono text-slate-900">{ticket.booking.id}</dd></div>
                  <div><dt className="text-slate-500">Ticket</dt><dd className="font-semibold text-slate-900">{ticket.ticketNumber} of {ticket.booking.ticketCount}</dd></div>
                  <div><dt className="text-slate-500">Customer</dt><dd className="font-semibold text-slate-900">{ticket.customerName}</dd></div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  {!ticketId && (
                    <Link className="inline-flex min-h-10 items-center rounded-lg border border-violet-200 px-3 text-sm font-semibold text-brand-700 hover:bg-violet-50" to={`/my-tickets/${bookingId}/${ticket.ticketId}`}>
                      View ticket
                    </Link>
                  )}
                  {ticket.qrCodeDataUrl && (
                    <a className="inline-flex min-h-10 items-center rounded-lg border border-violet-200 px-3 text-sm font-semibold text-brand-700 hover:bg-violet-50" href={`#qr-${ticket.ticketId}`}>
                      View QR code
                    </a>
                  )}
                  <button
                    className="inline-flex min-h-10 items-center rounded-lg bg-brand-700 px-3 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60"
                    disabled={downloading === ticket.ticketId}
                    onClick={() => download(ticket)}
                    type="button"
                  >
                    {downloading === ticket.ticketId ? "Preparing PDF…" : "Download ticket PDF"}
                  </button>
                </div>
              </div>
              {ticket.qrCodeDataUrl && (
                <div className="text-center" id={`qr-${ticket.ticketId}`}>
                  <img alt={`QR code for ticket ${ticket.ticketCode}`} className="mx-auto size-40 rounded-lg border border-slate-200 p-2" src={ticket.qrCodeDataUrl} />
                  <p className="mt-2 text-xs font-semibold text-slate-600">Present at event entry</p>
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
      {!visibleTickets.length && (
        <p className="mt-7 rounded-2xl border border-slate-200 bg-white p-6 text-center text-slate-600">
          {ticketId ? "Ticket not found in this booking." : "No tickets are available for this booking."}
        </p>
      )}
    </section>
  );
}
