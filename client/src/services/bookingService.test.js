import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api.js", () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
  },
}));

import api from "./api.js";
import {
  cancelBooking,
  createBooking,
  getBooking,
  listMyBookings,
} from "./bookingService.js";

const booking = {
  bookingId: "booking-1",
  eventId: "event-1",
  eventName: "Jazz Night",
  eventDate: "2027-01-01T10:00:00.000Z",
  venue: "The Hall",
  tickets: 2,
  pricePerTicket: 25000,
  totalPrice: 50000,
  bookingDate: "2026-12-10T10:00:00.000Z",
  status: "confirmed",
};

describe("bookingService API contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a booking with only the event ID and ticket quantity", async () => {
    api.post.mockResolvedValue({ data: { success: true, booking } });

    await expect(createBooking("event-1", 2)).resolves.toEqual({
      ...booking,
      id: booking.bookingId,
    });
    expect(api.post).toHaveBeenCalledWith("/bookings", {
      eventId: "event-1",
      tickets: 2,
    });
  });

  it("loads the authenticated user's paginated bookings", async () => {
    const pagination = { page: 2, limit: 20, total: 25, totalPages: 2 };
    api.get.mockResolvedValue({
      data: { success: true, bookings: [booking], pagination },
    });

    await expect(listMyBookings({ page: 2, limit: 20 })).resolves.toEqual({
      bookings: [{ ...booking, id: booking.bookingId }],
      pagination,
    });
    expect(api.get).toHaveBeenCalledWith("/bookings/my", {
      params: { page: 2, limit: 20 },
    });
  });

  it("loads booking details and cancels without sending owner or status fields", async () => {
    api.get.mockResolvedValue({ data: { success: true, booking } });
    api.patch.mockResolvedValue({
      data: { success: true, booking: { ...booking, status: "cancelled" } },
    });

    await expect(getBooking("booking-1")).resolves.toEqual({
      ...booking,
      id: booking.bookingId,
    });
    await expect(cancelBooking("booking-1")).resolves.toMatchObject({
      id: booking.bookingId,
      status: "cancelled",
    });

    expect(api.get).toHaveBeenCalledWith("/bookings/booking-1");
    expect(api.patch).toHaveBeenCalledWith("/bookings/booking-1/cancel");
  });
});
