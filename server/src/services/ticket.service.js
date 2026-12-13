import crypto from "node:crypto";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import Booking from "../models/booking.model.js";
import Payment from "../models/payment.model.js";
import Ticket from "../models/ticket.model.js";

const qrTokenBytes = 32;

function hashQrToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function clientOrigin() {
  return env.clientUrl.split(",")[0].trim().replace(/\/+$/, "");
}

function buildAdminQrUrl(ticketId, token) {
  const url = new URL("/admin/tickets", `${clientOrigin()}/`);
  const params = new URLSearchParams({ ticketId, token });
  url.hash = params.toString();
  return url.toString();
}

export async function createTicketsForBooking(booking, session) {
  const existingQuery = Ticket.find({ booking: booking._id })
    .select("ticketNumber")
    .lean();
  if (session) existingQuery.session(session);
  const existing = await existingQuery;
  if (existing.length > booking.tickets) {
    throw new Error("Ticket count exceeds confirmed booking quantity");
  }

  const existingNumbers = new Set(existing.map((ticket) => ticket.ticketNumber));
  if (
    existingNumbers.size !== existing.length ||
    [...existingNumbers].some((number) =>
      !Number.isSafeInteger(number) || number < 1 || number > booking.tickets
    )
  ) {
    throw new Error("Existing ticket sequence is inconsistent with its booking");
  }
  const records = [];
  for (let ticketNumber = 1; ticketNumber <= booking.tickets; ticketNumber += 1) {
    if (existingNumbers.has(ticketNumber)) continue;
    records.push({
      booking: booking._id,
      event: booking.event,
      user: booking.user,
      ticketId: crypto.randomUUID(),
      ticketNumber,
      ticketCode: `EB-${crypto.randomBytes(8).toString("hex").toUpperCase()}`,
      status: booking.status === "cancelled" ? "CANCELLED" : "VALID",
    });
  }
  if (records.length) {
    await Ticket.create(records, session ? { session, ordered: true } : undefined);
  }
}

export async function ensureTicketsForBooking(bookingId) {
  const session = await mongoose.startSession();
  let created = false;
  try {
    await session.withTransaction(async () => {
      const booking = await Booking.findOne({
        _id: bookingId,
        status: { $in: ["confirmed", "cancelled"] },
      }).session(session);
      if (!booking) return;
      const payment = await Payment.findOne({
        booking: booking._id,
        status: { $in: ["SUCCESS", "REFUND_PENDING", "REFUNDED"] },
      }).session(session);
      if (!payment) return;
      await createTicketsForBooking(booking, session);
      created = true;
    });
  } finally {
    await session.endSession();
  }
  return created;
}

async function issueQrCode(ticket) {
  const token = crypto.randomBytes(qrTokenBytes).toString("base64url");
  const qrCodeDataUrl = await QRCode.toDataURL(
    buildAdminQrUrl(ticket.ticketId, token),
    {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 320,
    }
  );
  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: "VALID" },
    {
      $push: {
        qrTokenHashes: {
          $each: [hashQrToken(token)],
          $slice: -10,
        },
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) {
    throw new Error("Ticket changed while issuing its QR credential");
  }
  return qrCodeDataUrl;
}

function publicTicket(ticket, event, booking, user, qrCodeDataUrl = null) {
  return {
    ticketId: ticket.ticketId,
    ticketNumber: ticket.ticketNumber,
    ticketCode: ticket.ticketCode,
    status: ticket.status,
    createdAt: ticket.createdAt,
    checkedInAt: ticket.checkedInAt || null,
    event: {
      id: event._id.toString(),
      name: event.name,
      eventDate: event.eventDate,
      timezone: event.timezone,
      venue: event.venue,
      imageUrl: event.imageUrl || "",
      imageAlt: event.imageAlt || "",
    },
    booking: {
      id: booking._id.toString(),
      bookingDate: booking.bookingDate,
      status: booking.status,
      ticketCount: booking.tickets,
    },
    customerName: user.name,
    qrCodeDataUrl,
  };
}

async function getOwnerBooking(bookingId, userId) {
  const booking = await Booking.findOne({
    _id: bookingId,
    user: userId,
    status: { $in: ["confirmed", "cancelled"] },
  })
    .populate("event")
    .populate({ path: "user", select: "name" })
    .lean();
  if (!booking?.event || !booking.user) return null;

  const payment = await Payment.findOne({
    booking: booking._id,
    status: { $in: ["SUCCESS", "REFUND_PENDING", "REFUNDED"] },
  }).select("_id");
  if (!payment) return null;

  await ensureTicketsForBooking(booking._id);
  return booking;
}

export async function listBookingTickets(bookingId, userId) {
  const booking = await getOwnerBooking(bookingId, userId);
  if (!booking) return null;

  const records = await Ticket.find({ booking: booking._id })
    .sort({ ticketNumber: 1 })
    .lean();
  if (records.length !== booking.tickets) {
    throw new Error("Ticket records do not match the confirmed booking quantity");
  }

  const tickets = await Promise.all(records.map(async (ticket) => {
    const qrCodeDataUrl = ticket.status === "VALID"
      ? await issueQrCode(ticket)
      : null;
    return publicTicket(ticket, booking.event, booking, booking.user, qrCodeDataUrl);
  }));
  return {
    booking: {
      id: booking._id.toString(),
      status: booking.status,
      ticketCount: booking.tickets,
    },
    tickets,
  };
}

async function getOwnedTicket(ticketId, userId) {
  const ticket = await Ticket.findOne({ ticketId, user: userId })
    .populate("event")
    .populate({
      path: "booking",
      populate: { path: "user", select: "name" },
    });
  if (!ticket?.event || !ticket.booking?.user) return null;
  const payment = await Payment.findOne({
    booking: ticket.booking._id,
    status: { $in: ["SUCCESS", "REFUND_PENDING", "REFUNDED"] },
  }).select("_id");
  return payment ? ticket : null;
}

function makePdfBuffer(ticket, qrBuffer) {
  return new Promise((resolve, reject) => {
    const document = new PDFDocument({ size: "A4", margin: 48 });
    const chunks = [];
    document.on("data", (chunk) => chunks.push(chunk));
    document.on("error", reject);
    document.on("end", () => resolve(Buffer.concat(chunks)));

    document
      .fontSize(12)
      .fillColor("#6d28d9")
      .text("EVENTBOOK · INDIVIDUAL DIGITAL TICKET", { align: "center" });
    document.moveDown(2);
    document.fontSize(24).fillColor("#111827").text(ticket.event.name);
    document.moveDown();
    document.fontSize(12).fillColor("#374151");
    document.text(`Date: ${ticket.event.eventDate.toLocaleString("en-IN", {
      timeZone: ticket.event.timezone || "UTC",
    })}`);
    document.text(`Venue: ${ticket.event.venue}`);
    document.text(`Customer: ${ticket.booking.user.name}`);
    document.text(`Booking reference: ${ticket.booking._id}`);
    document.text(`Ticket ID: ${ticket.ticketId}`);
    document.text(`Ticket ${ticket.ticketNumber} of ${ticket.booking.tickets}`);
    document.moveDown();
    document.fontSize(16).fillColor("#111827").text(`Ticket code: ${ticket.ticketCode}`);
    document.fontSize(12).fillColor(
      ticket.status === "VALID" ? "#047857" : "#b91c1c"
    ).text(`Status: ${ticket.status}`);
    if (ticket.checkedInAt) {
      document.fillColor("#374151").text(`Checked in: ${ticket.checkedInAt.toISOString()}`);
    }
    if (qrBuffer && ticket.status === "VALID") {
      document.moveDown();
      document.image(qrBuffer, { fit: [190, 190], align: "center" });
      document.moveDown();
      document.fontSize(9).fillColor("#6b7280").text(
        "Present this individual QR code at event entry. Each ticket has a separate credential.",
        { align: "center" }
      );
    } else {
      document.moveDown();
      document.fontSize(11).fillColor("#b91c1c").text(
        "This ticket is no longer valid for entry.",
        { align: "center" }
      );
    }
    document.end();
  });
}

export async function downloadOwnedTicketPdf(ticketId, userId) {
  const ticket = await getOwnedTicket(ticketId, userId);
  if (!ticket) return null;
  let qrBuffer = null;
  if (ticket.status === "VALID") {
    const qrCodeDataUrl = await issueQrCode(ticket);
    qrBuffer = Buffer.from(qrCodeDataUrl.split(",")[1], "base64");
  }
  return {
    ticketCode: ticket.ticketCode,
    buffer: await makePdfBuffer(ticket, qrBuffer),
  };
}

export async function listAdminTickets({
  eventId,
  search,
  status,
  skip,
  limit,
}) {
  const filter = {};
  if (eventId) filter.event = eventId;
  if (status) filter.status = status;
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.ticketCode = { $regex: escaped, $options: "i" };
  }
  const [records, total] = await Promise.all([
    Ticket.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate("event", "name eventDate timezone venue")
      .populate({
        path: "booking",
        select: "status tickets",
        populate: { path: "user", select: "name" },
      })
      .lean(),
    Ticket.countDocuments(filter),
  ]);
  return {
    tickets: records.map((ticket) => ({
      ticketId: ticket.ticketId,
      ticketCode: ticket.ticketCode,
      ticketNumber: ticket.ticketNumber,
      status: ticket.status,
      checkedInAt: ticket.checkedInAt || null,
      event: ticket.event
        ? {
            id: ticket.event._id.toString(),
            name: ticket.event.name,
            eventDate: ticket.event.eventDate,
            timezone: ticket.event.timezone,
            venue: ticket.event.venue,
          }
        : null,
      bookingId: ticket.booking?._id.toString() || null,
      customerName: ticket.booking?.user?.name || "Unavailable",
      bookingStatus: ticket.booking?.status || "unavailable",
    })),
    total,
  };
}

function compareQrToken(token, storedHashes) {
  if (
    typeof token !== "string" ||
    !/^[A-Za-z0-9_-]{43}$/.test(token) ||
    !Array.isArray(storedHashes)
  ) {
    return false;
  }
  const received = Buffer.from(hashQrToken(token), "hex");
  return storedHashes.some((storedHash) => {
    const stored = Buffer.from(storedHash, "hex");
    return received.length === stored.length && crypto.timingSafeEqual(received, stored);
  });
}

export async function checkInTicket({ ticketId, ticketCode, token }) {
  const selector = ticketId ? { ticketId } : { ticketCode };
  const ticket = await Ticket.findOne(selector).select("+qrTokenHashes");
  if (!ticket) return { unknown: true };
  if (ticket.status === "CANCELLED") return { cancelled: true };
  if (ticket.status === "CHECKED_IN") return { alreadyCheckedIn: true };
  const tokenHash = token ? hashQrToken(token) : "";
  if (token && !compareQrToken(token, ticket.qrTokenHashes)) {
    return { invalidToken: true };
  }

  const booking = await Booking.findOne({
    _id: ticket.booking,
    status: "confirmed",
  }).select("_id");
  if (!booking) return { unpaid: true };
  const payment = await Payment.findOne({
    booking: ticket.booking,
    status: "SUCCESS",
  }).select("_id");
  if (!payment) return { unpaid: true };

  const updateFilter = { _id: ticket._id, status: "VALID" };
  if (token) updateFilter.qrTokenHashes = tokenHash;
  const checkedIn = await Ticket.findOneAndUpdate(
    updateFilter,
    {
      $set: { status: "CHECKED_IN", checkedInAt: new Date() },
      $unset: { qrTokenHashes: 1 },
    },
    { returnDocument: "after" }
  )
    .populate("event", "name eventDate venue")
    .populate({ path: "booking", populate: { path: "user", select: "name" } });
  if (!checkedIn) {
    const current = await Ticket.findById(ticket._id).select("status");
    if (current?.status === "CHECKED_IN") return { alreadyCheckedIn: true };
    if (current?.status === "CANCELLED") return { cancelled: true };
    return { invalidToken: true };
  }
  return {
    ticket: {
      ticketId: checkedIn.ticketId,
      ticketCode: checkedIn.ticketCode,
      ticketNumber: checkedIn.ticketNumber,
      status: checkedIn.status,
      checkedInAt: checkedIn.checkedInAt,
      eventName: checkedIn.event?.name || "Unavailable",
      customerName: checkedIn.booking?.user?.name || "Unavailable",
    },
  };
}
