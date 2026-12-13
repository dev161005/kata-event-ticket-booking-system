import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const services = vi.hoisted(() => ({
  auth: {
    getCurrentUser: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  },
  events: {
    addEventSeats: vi.fn(),
    archiveEvent: vi.fn(),
    createEvent: vi.fn(),
    getEvent: vi.fn(),
    listEvents: vi.fn(),
    updateEvent: vi.fn(),
  },
  bookings: {
    cancelBooking: vi.fn(),
    createBooking: vi.fn(),
    getBooking: vi.fn(),
    listMyBookings: vi.fn(),
    getTicketAllowance: vi.fn(),
  },
  payments: {
    createPaymentCheckout: vi.fn(),
    getPayment: vi.fn(),
    verifyPayment: vi.fn(),
  },
  tickets: {
    checkInTicket: vi.fn(),
    downloadTicketPdf: vi.fn(),
    listAdminTickets: vi.fn(),
    listBookingTickets: vi.fn(),
  },
}));

vi.mock("./services/authService.js", () => services.auth);
vi.mock("./services/eventService.js", () => services.events);
vi.mock("./services/bookingService.js", () => services.bookings);
vi.mock("./services/paymentService.js", () => services.payments);
vi.mock("./services/ticketService.js", () => services.tickets);

import App from "./App.jsx";

const event = {
  id: "507f1f77bcf86cd799439011",
  name: "Rooftop Jazz Evening",
  description: "An evening of live jazz.",
  venue: "The Glasshouse, Mumbai",
  category: "Music",
  imageUrl: "/images/homepage/live-music.webp",
  eventDate: "2027-01-08T19:00:00.000Z",
  price: 125000,
  availableSeats: 42,
  totalSeats: 180,
  isArchived: false,
};
const user = {
  id: "507f1f77bcf86cd799439012",
  name: "Taylor Example",
  email: "taylor@example.test",
  role: "user",
};
const admin = { ...user, role: "admin" };
const confirmedBooking = {
  id: "507f1f77bcf86cd799439013",
  eventId: event.id,
  eventName: event.name,
  eventDate: event.eventDate,
  venue: event.venue,
  tickets: 2,
  pricePerTicket: 125000,
  totalPrice: 250000,
  bookingDate: "2026-12-10T10:00:00.000Z",
  status: "confirmed",
};

function renderAt(path, token, currentUser = user) {
  window.history.replaceState({}, "", path);
  if (token) sessionStorage.setItem("eventbook.authToken", token);
  services.auth.getCurrentUser.mockResolvedValue(currentUser);
  return render(<App />);
}

afterEach(cleanup);

beforeEach(() => {
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
  vi.clearAllMocks();
  window.scrollTo = vi.fn();
  window.Razorpay = vi.fn(function MockRazorpay() {
    this.on = vi.fn();
    this.open = vi.fn();
  });
  services.auth.getCurrentUser.mockResolvedValue(user);
  services.auth.login.mockResolvedValue({ token: "jwt-user", user });
  services.auth.register.mockResolvedValue(user);
  services.events.listEvents.mockImplementation(async (params = {}) =>
    params.section === "past"
      ? { events: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } }
      : {
          events: [event],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        }
  );
  services.bookings.getTicketAllowance.mockResolvedValue({
    activeTickets: 0,
    remainingTickets: 10,
    maximumTickets: 10,
  });
  services.events.getEvent.mockResolvedValue(event);
  services.events.createEvent.mockResolvedValue(event);
  services.events.updateEvent.mockResolvedValue(event);
  services.events.archiveEvent.mockResolvedValue(event);
  services.events.addEventSeats.mockResolvedValue(event);
  services.bookings.createBooking.mockResolvedValue(confirmedBooking);
  services.bookings.listMyBookings.mockResolvedValue({
    bookings: [confirmedBooking],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  services.tickets.listBookingTickets.mockResolvedValue({
    booking: { id: confirmedBooking.id, status: "confirmed", ticketCount: 2 },
    tickets: [1, 2].map((ticketNumber) => ({
      ticketId: `123e4567-e89b-42d3-a456-42661417400${ticketNumber}`,
      ticketNumber,
      ticketCode: `EB-UNIQUE${ticketNumber}`,
      status: "VALID",
      event: {
        id: event.id,
        name: event.name,
        eventDate: event.eventDate,
        venue: event.venue,
        imageUrl: event.imageUrl,
      },
      booking: { id: confirmedBooking.id, ticketCount: 2 },
      customerName: user.name,
      qrCodeDataUrl: `data:image/png;base64,QR${ticketNumber}`,
    })),
  });
  services.tickets.listAdminTickets.mockResolvedValue({
    tickets: [],
    pagination: { page: 1, limit: 50, total: 0, totalPages: 0 },
  });
  services.bookings.getBooking.mockResolvedValue(confirmedBooking);
  services.bookings.cancelBooking.mockResolvedValue({
    ...confirmedBooking,
    status: "cancelled",
  });
  services.payments.createPaymentCheckout.mockResolvedValue({
    razorpay: {
      keyId: "rzp_test_mock",
      orderId: "order_mock_1",
      amount: 250000,
      currency: "INR",
    },
    payment: {
      id: "507f1f77bcf86cd799439017",
      transactionId: "demo-transaction-1",
      paymentMethod: "RAZORPAY",
      amount: 250000,
      status: "PENDING",
    },
    booking: confirmedBooking,
  });
});

describe("API-integrated frontend", () => {
  it("shows each individual ticket, code, and QR for a paid booking", async () => {
    renderAt(`/my-tickets/${confirmedBooking.id}`, "user-jwt");

    expect(await screen.findByRole("heading", { name: /my tickets/i })).toBeInTheDocument();
    expect(screen.getByText("EB-UNIQUE1")).toBeInTheDocument();
    expect(screen.getByText("EB-UNIQUE2")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /qr code for ticket EB-UNIQUE1/i }))
      .toHaveAttribute("src", "data:image/png;base64,QR1");
    expect(screen.getAllByRole("button", { name: /download ticket pdf/i })).toHaveLength(2);
    expect(services.tickets.listBookingTickets).toHaveBeenCalledWith(
      confirmedBooking.id,
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
  });

  it("opens a selected ticket separately from the booking ticket list", async () => {
    renderAt(
      `/my-tickets/${confirmedBooking.id}/123e4567-e89b-42d3-a456-426614174001`,
      "user-jwt"
    );

    expect(await screen.findByRole("heading", { name: /ticket details/i })).toBeInTheDocument();
    expect(screen.getByText("EB-UNIQUE1")).toBeInTheDocument();
    expect(screen.queryByText("EB-UNIQUE2")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to all tickets/i }))
      .toHaveAttribute("href", `/my-tickets/${confirmedBooking.id}`);
  });

  it("renders admin ticket management behind the admin route", async () => {
    services.tickets.listAdminTickets.mockResolvedValue({
      tickets: [{
        ticketId: "123e4567-e89b-42d3-a456-426614174001",
        ticketCode: "EB-ADMIN-123",
        ticketNumber: 1,
        status: "VALID",
        event: { name: event.name, eventDate: event.eventDate, venue: event.venue },
        customerName: user.name,
        bookingId: confirmedBooking.id,
      }],
      pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
    });

    renderAt("/admin/tickets", "admin-jwt", admin);

    expect(await screen.findByRole("heading", { name: /ticket management/i })).toBeInTheDocument();
    expect(await screen.findByText("EB-ADMIN-123")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /scan qr code/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /validate and check in/i })).toBeInTheDocument();
  });

  it("authenticates with the backend, stores its token in the tab, and loads bookings", async () => {
    renderAt("/login");
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: user.email },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "private-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(await screen.findByRole("heading", { name: /discover.*book.*amazing events/i })).toBeInTheDocument();
    window.history.pushState({}, "", "/my-bookings");
    fireEvent.popState(window);
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
    expect(await screen.findByText(confirmedBooking.eventName)).toBeInTheDocument();
    expect(services.auth.login).toHaveBeenCalledWith({
      email: user.email,
      password: "private-password",
    });
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("jwt-user");
    expect(sessionStorage.getItem("password")).toBeNull();
    expect(services.bookings.listMyBookings).toHaveBeenCalledWith(
      { page: 1, limit: 20 },
      expect.any(Object)
    );
  });

  it("restores a session through /auth/me and shows backend event prices in paise", async () => {
    renderAt("/events", "existing-jwt");

    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    expect(services.auth.getCurrentUser).toHaveBeenCalledOnce();
    expect(services.events.listEvents).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20 }),
      expect.any(Object)
    );
    expect(services.events.listEvents.mock.calls[0][0]).not.toHaveProperty("search");
    expect(services.events.listEvents.mock.calls[0][0]).not.toHaveProperty("minPrice");
    expect(screen.getByText("₹1,250.00")).toBeInTheDocument();
  });

  it("sends search and INR-entered price filters as backend paise query values", async () => {
    renderAt("/events");
    await screen.findByRole("heading", { name: event.name });
    fireEvent.change(screen.getByRole("searchbox", { name: /search events/i }), {
      target: { value: "jazz" },
    });
    fireEvent.change(screen.getByLabelText(/minimum price/i), {
      target: { value: "1000" },
    });

    await waitFor(() => {
      expect(services.events.listEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: "jazz", minPrice: 100000 }),
        expect.any(Object)
      );
    });
  });

  it("opens Razorpay checkout before creating a confirmed booking", async () => {
    renderAt(`/events/${event.id}`, "user-jwt");
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/ticket quantity/i), {
      target: { value: "2" },
    });
    fireEvent.click(screen.getByRole("button", { name: /continue booking/i }));

    expect(await screen.findByRole("heading", { name: /razorpay test checkout/i })).toBeInTheDocument();
    const payButton = screen.getByRole("button", { name: /pay securely with razorpay/i });
    await waitFor(() => expect(payButton).toBeEnabled());
    fireEvent.click(payButton);
    await waitFor(() => {
      expect(services.payments.createPaymentCheckout).toHaveBeenCalledWith(
        event.id,
        2,
        "RAZORPAY",
        expect.any(String)
      );
    });
    expect(services.bookings.createBooking).not.toHaveBeenCalled();
  });

  it("shows the event image in a sized hero on the detail page", async () => {
    renderAt(`/events/${event.id}`);

    const image = await screen.findByRole("img", { name: /rooftop jazz evening/i });
    expect(image).toHaveAttribute("src", event.imageUrl);
    expect(image.parentElement).toHaveClass("h-full", "w-full");
    expect(image.parentElement.parentElement).toHaveClass("h-56", "sm:h-80");
  });

  it("keeps the user on event details and displays a backend booking conflict", async () => {
    services.payments.createPaymentCheckout.mockRejectedValue({
      response: { status: 409, data: { message: "Insufficient available seats" } },
    });
    renderAt(`/events/${event.id}`, "user-jwt");
    await screen.findByRole("heading", { name: event.name });
    fireEvent.click(screen.getByRole("button", { name: /continue booking/i }));
    expect(await screen.findByRole("heading", { name: /razorpay test checkout/i })).toBeInTheDocument();
    const payButton = screen.getByRole("button", { name: /pay securely with razorpay/i });
    await waitFor(() => expect(payButton).toBeEnabled());
    fireEvent.click(payButton);
    expect(await screen.findByRole("alert")).toHaveTextContent(/insufficient available seats/i);
    expect(window.location.pathname).toBe(`/checkout/${event.id}`);
    expect(services.payments.createPaymentCheckout).toHaveBeenCalledWith(
      event.id,
      1,
      "RAZORPAY",
      expect.any(String)
    );
  });

  it("requires confirmation and refreshes history after backend cancellation", async () => {
    renderAt("/my-bookings", "user-jwt");
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /cancel booking/i }));

    expect(screen.getByRole("dialog", { name: /confirm cancellation/i })).toBeInTheDocument();
    expect(services.bookings.cancelBooking).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(services.bookings.cancelBooking).toHaveBeenCalledWith(confirmedBooking.id);
      expect(services.bookings.listMyBookings).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText(/booking cancelled/i)).toBeInTheDocument();
  });

  it("surfaces API errors without substituting demo behavior", async () => {
    services.events.listEvents.mockRejectedValue({
      response: { status: 500, data: { message: "Internal server error" } },
    });
    renderAt("/events");

    expect(await screen.findByRole("alert")).toHaveTextContent(/server could not complete/i);
    expect(services.events.listEvents).toHaveBeenCalled();
  });

  it("loads real admin event data and does not report an unavailable archive count as zero", async () => {
    services.auth.getCurrentUser.mockResolvedValue(admin);
    renderAt("/admin", "admin-jwt", admin);

    expect(await screen.findByRole("heading", { name: /admin dashboard/i })).toBeInTheDocument();
    expect(services.events.listEvents).toHaveBeenCalled();
    expect(screen.getByText(/not available/i)).toBeInTheDocument();
  });

  it("sends seat additions to the admin API using an integer quantity", async () => {
    services.auth.getCurrentUser.mockResolvedValue(admin);
    renderAt("/admin", "admin-jwt", admin);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.change(await screen.findByLabelText(new RegExp(`seats to add for ${event.name}`, "i")), {
      target: { value: "7" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add seats/i }));

    await waitFor(() => {
      expect(services.events.addEventSeats).toHaveBeenCalledWith(event.id, 7);
    });
    expect(await screen.findByText(/seats added/i)).toBeInTheDocument();
  });
});
