import api from "./api.js";

export async function listBookingTickets(bookingId, options = {}) {
  const { data } = await api.get(`/tickets/bookings/${bookingId}`, {
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return data;
}

export async function downloadTicketPdf(ticketId) {
  const { data } = await api.get(`/tickets/${ticketId}/pdf`, {
    responseType: "blob",
  });
  return data;
}

export async function listAdminTickets(params = {}, options = {}) {
  const { data } = await api.get("/admin/tickets", {
    params,
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return data;
}

export async function checkInTicket(input) {
  const { data } = await api.post("/admin/tickets/check-in", input);
  return data.ticket;
}
