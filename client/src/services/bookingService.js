import api from "./api.js";

function normalizeBooking(booking) {
  if (!booking) return null;
  return { ...booking, id: String(booking.bookingId || booking.id) };
}

export async function createBooking(eventId, tickets) {
  const { data } = await api.post("/bookings", { eventId, tickets });
  return normalizeBooking(data.booking);
}

export async function listMyBookings({ page = 1, limit = 20 } = {}, options = {}) {
  const { data } = await api.get("/bookings/my", {
    params: { page, limit },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return {
    bookings: data.bookings.map(normalizeBooking),
    pagination: data.pagination,
  };
}

export async function getBooking(id, options = {}) {
  const config = options.signal ? { signal: options.signal } : undefined;
  const { data } = config
    ? await api.get(`/bookings/${id}`, config)
    : await api.get(`/bookings/${id}`);
  return normalizeBooking(data.booking);
}

export async function getTicketAllowance(eventId) {
  const { data } = await api.get(`/bookings/allowance/${eventId}`);
  return data;
}

export async function cancelBooking(id) {
  const { data } = await api.patch(`/bookings/${id}/cancel`);
  return normalizeBooking(data.booking);
}
