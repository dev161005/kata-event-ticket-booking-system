import mongoose from "mongoose";
import {
  checkInTicket,
  downloadOwnedTicketPdf,
  listBookingTickets,
} from "../services/ticket.service.js";

function respondError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

export async function listMine(req, res) {
  if (!mongoose.isValidObjectId(req.params.bookingId)) {
    return respondError(res, 400, "Invalid booking ID");
  }
  try {
    const result = await listBookingTickets(req.params.bookingId, req.user._id);
    if (!result) return respondError(res, 404, "Paid booking not found");
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error(`Customer ticket retrieval failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to load tickets");
  }
}

export async function downloadMine(req, res) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.ticketId)) {
    return respondError(res, 400, "Invalid ticket ID");
  }
  try {
    const result = await downloadOwnedTicketPdf(req.params.ticketId, req.user._id);
    if (!result) return respondError(res, 404, "Ticket not found");
    res.set({
      "Cache-Control": "no-store",
      "Content-Disposition": `attachment; filename="eventbook-${result.ticketCode}.pdf"`,
      "Content-Type": "application/pdf",
    });
    return res.status(200).send(result.buffer);
  } catch (error) {
    console.error(`Ticket PDF generation failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to generate ticket PDF");
  }
}

export async function checkIn(req, res) {
  const { ticketCode, ticketId, token } = req.body || {};
  const manualCheckIn =
    typeof ticketCode === "string" &&
    /^[A-Z0-9-]{6,32}$/i.test(ticketCode) &&
    ticketId === undefined &&
    token === undefined;
  const qrCheckIn =
    typeof ticketId === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ticketId) &&
    typeof token === "string" &&
    /^[A-Za-z0-9_-]{43}$/.test(token) &&
    ticketCode === undefined;
  if (!manualCheckIn && !qrCheckIn) {
    return respondError(res, 400, "Provide a ticket code or a valid QR credential");
  }

  try {
    const result = await checkInTicket({
      ...(manualCheckIn ? { ticketCode: ticketCode.toUpperCase() } : { ticketId, token }),
    });
    if (result.unknown) return respondError(res, 404, "Ticket not found");
    if (result.invalidToken) return respondError(res, 400, "Invalid ticket QR credential");
    if (result.unpaid) return respondError(res, 409, "Ticket booking is not confirmed as paid");
    if (result.cancelled) return respondError(res, 409, "Ticket is cancelled");
    if (result.alreadyCheckedIn) return respondError(res, 409, "Ticket already checked in.");
    return res.status(200).json({ success: true, ticket: result.ticket });
  } catch (error) {
    console.error(`Admin ticket check-in failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to check in ticket");
  }
}
