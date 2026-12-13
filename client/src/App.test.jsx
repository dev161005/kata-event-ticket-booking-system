import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
    searchEventImage: vi.fn(),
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
}));

vi.mock("./services/authService.js", () => services.auth);
vi.mock("./services/eventService.js", () => services.events);
vi.mock("./services/bookingService.js", () => services.bookings);
vi.mock("./services/paymentService.js", () => services.payments);

import App from "./App.jsx";

const eventId = "507f1f77bcf86cd799439011";
const user = {
  id: "507f1f77bcf86cd799439012",
  name: "Taylor Example",
  email: "taylor@example.test",
  role: "user",
};
const admin = { ...user, role: "admin", email: "admin@example.test" };
const event = {
  id: eventId,
  eventCode: "JAZZ-2030",
  name: "Rooftop Jazz Evening",
  description: "An evening of live jazz.",
  venue: "The Glasshouse, Mumbai",
  category: "Music",
  eventDate: "2030-01-08T19:00:00.000Z",
  price: 125000,
  availableSeats: 42,
  totalSeats: 180,
  isArchived: false,
};
const indieEvent = {
  ...event,
  id: "507f1f77bcf86cd799439014",
  eventCode: "INDIE-2030",
  name: "Indie in the Park",
  price: 45000,
};
const foodEvent = {
  ...event,
  id: "507f1f77bcf86cd799439015",
  eventCode: "FOOD-2030",
  name: "Coastal Food Festival",
  category: "Food",
  price: 95000,
};
const confirmedBooking = {
  id: "507f1f77bcf86cd799439013",
  eventId,
  eventName: event.name,
  eventDate: event.eventDate,
  venue: event.venue,
  tickets: 2,
  pricePerTicket: 125000,
  totalPrice: 250000,
  bookingDate: "2026-12-10T10:00:00.000Z",
  status: "confirmed",
};
const cancelledBooking = {
  ...confirmedBooking,
  id: "507f1f77bcf86cd799439016",
  eventName: foodEvent.name,
  status: "cancelled",
};

let apiEvents;
let apiBookings;

function renderAt(path) {
  window.history.replaceState({}, "", path);
  return render(<App />);
}

function signInAs(email = user.email) {
  services.auth.login.mockResolvedValue(
    email === admin.email
      ? { token: "admin-token", user: admin }
      : { token: "user-token", user }
  );
  fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "private-password" } });
  fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
}

async function openMyBookingsAfterSignIn() {
  await screen.findByRole("heading", { name: /discover.*book.*amazing events/i });
  window.history.pushState({}, "", "/my-bookings");
  fireEvent.popState(window);
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.useRealTimers();
});

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  sessionStorage.clear();
  vi.clearAllMocks();
  window.scrollTo = vi.fn();
  window.Razorpay = vi.fn(function MockRazorpay() {
    this.on = vi.fn();
    this.open = vi.fn();
  });
  apiEvents = [event, indieEvent, foodEvent, ...Array.from({ length: 18 }, (_, index) => ({
    ...event,
    id: `507f1f77bcf86cd79943${String(index + 100).padStart(4, "0")}`,
    eventCode: `COMMUNITY-${index}`,
    name: `Community Gathering ${index + 1}`,
    category: "Community",
    price: 25000,
  }))];
  apiBookings = [confirmedBooking, cancelledBooking];

  services.auth.getCurrentUser.mockResolvedValue(user);
  services.bookings.getTicketAllowance.mockResolvedValue({
    activeTickets: 0,
    remainingTickets: 10,
    maximumTickets: 10,
  });
  services.auth.register.mockResolvedValue({ token: "jwt-user", user });
  services.events.listEvents.mockImplementation(async (params = {}) => {
    let filtered = [...apiEvents];
    if (params.search) {
      filtered = filtered.filter((item) => item.name.toLowerCase().includes(params.search.toLowerCase()));
    }
    if (params.venue) {
      filtered = filtered.filter((item) => item.venue.toLowerCase().includes(params.venue.toLowerCase()));
    }
    if (params.category) filtered = filtered.filter((item) => item.category.toLowerCase() === params.category.toLowerCase());
    if (params.minPrice !== undefined) filtered = filtered.filter((item) => item.price >= params.minPrice);
    if (params.maxPrice !== undefined) filtered = filtered.filter((item) => item.price <= params.maxPrice);
    if (params.startDate) filtered = filtered.filter((item) => new Date(item.eventDate) >= new Date(params.startDate));
    if (params.endDate) filtered = filtered.filter((item) => new Date(item.eventDate) <= new Date(`${params.endDate}T23:59:59.999Z`));
    if (params.section === "upcoming") {
      filtered = filtered.filter((item) => new Date(item.eventDate).getTime() >= Date.now());
    }
    if (params.section === "past") {
      filtered = filtered.filter((item) => new Date(item.eventDate).getTime() < Date.now());
    }
    if (params.sortBy === "price") filtered.sort((a, b) => a.price - b.price);
    if (params.sortBy === "name") filtered.sort((a, b) => a.name.localeCompare(b.name));
    if (params.order === "desc") filtered.reverse();
    const limit = params.limit || 20;
    const page = params.page || 1;
    return {
      events: filtered.slice((page - 1) * limit, page * limit),
      pagination: { page, limit, total: filtered.length, totalPages: Math.ceil(filtered.length / limit) },
    };
  });
  services.events.getEvent.mockImplementation(async (id) => apiEvents.find((item) => item.id === id) || null);
  services.events.createEvent.mockImplementation(async (payload) => {
    const created = { ...event, ...payload, id: "507f1f77bcf86cd799439099", availableSeats: payload.totalSeats };
    apiEvents.unshift(created);
    return created;
  });
  services.events.updateEvent.mockImplementation(async (id, payload) => {
    apiEvents = apiEvents.map((item) => item.id === id ? { ...item, ...payload } : item);
    return apiEvents.find((item) => item.id === id);
  });
  services.events.archiveEvent.mockResolvedValue(event);
  services.events.addEventSeats.mockResolvedValue(event);
  services.events.searchEventImage.mockResolvedValue({
    imageUrl: "/images/homepage/concert-live.webp",
    imageAlt: "Test event image",
    imageSource: "local-category-fallback",
  });
  services.bookings.listMyBookings.mockImplementation(async () => ({
    bookings: apiBookings,
    pagination: { page: 1, limit: 20, total: apiBookings.length, totalPages: 1 },
  }));
  services.bookings.createBooking.mockResolvedValue(confirmedBooking);
  services.bookings.getBooking.mockImplementation(async (id) =>
    [...apiBookings, confirmedBooking].find((item) => item.id === id) || confirmedBooking
  );
  services.bookings.cancelBooking.mockImplementation(async (id) => {
    apiBookings = apiBookings.map((item) => item.id === id ? { ...item, status: "cancelled" } : item);
    return { ...confirmedBooking, id, status: "cancelled" };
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
      paymentId: "507f1f77bcf86cd799439017",
      transactionId: "order_mock_1",
      paymentMethod: "RAZORPAY",
      amount: 250000,
      status: "PENDING",
      expiresAt: "2030-01-08T19:15:00.000Z",
    },
    booking: confirmedBooking,
  });
  services.payments.getPayment.mockResolvedValue({
    payment: {
      id: "507f1f77bcf86cd799439017",
      paymentId: "507f1f77bcf86cd799439017",
      transactionId: "demo-transaction-1",
      paymentMethod: "RAZORPAY",
      amount: 250000,
      status: "PENDING",
      expiresAt: "2030-01-08T19:15:00.000Z",
    },
    booking: confirmedBooking,
  });
  services.payments.verifyPayment.mockResolvedValue({
    payment: {
      id: "507f1f77bcf86cd799439017",
      paymentId: "507f1f77bcf86cd799439017",
      transactionId: "order_mock_1",
      paymentMethod: "RAZORPAY",
      amount: 250000,
      status: "SUCCESS",
      paymentReference: "pay_mock_1",
    },
    booking: confirmedBooking,
  });
});

describe("application shell", () => {
  it("uses a consistent responsive content container on public and account pages", async () => {
    const home = renderAt("/");
    expect(home.container.querySelector(".home-hero-content")).toHaveClass("page-container");
    home.unmount();

    renderAt("/events");
    expect(screen.getByRole("heading", { name: /find your next experience/i }).closest("section")).toHaveClass("page-container");
    cleanup();

    renderAt("/login");
    expect(screen.getByRole("heading", { name: /sign in to eventbook/i }).closest("section")).toHaveClass("page-container");
  });

  it("uses the matching content width variants for booking and admin screens", async () => {
    sessionStorage.setItem("eventbook.authToken", "test-token");
    services.auth.getCurrentUser.mockResolvedValue(user);
    renderAt("/my-bookings");
    await waitFor(() => expect(screen.getByRole("heading", { name: /my bookings/i })).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: /my bookings/i }).closest("section")).toHaveClass("page-container", "page-container--medium");
    cleanup();

    renderAt(`/bookings/${confirmedBooking.id}`);
    await waitFor(() => expect(screen.getByRole("heading", { name: /booking details/i })).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: /booking details/i }).closest("section")).toHaveClass("page-container", "page-container--narrow");
    cleanup();

    services.auth.getCurrentUser.mockResolvedValue(admin);
    renderAt("/admin/events/new");
    await waitFor(() => expect(screen.getByRole("heading", { name: /create event/i })).toBeInTheDocument());
    expect(screen.getByRole("heading", { name: /create event/i }).closest("section")).toHaveClass("admin-page-container", "admin-page-container--medium");
  });

  it("renders the redesigned public visual shell", async () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: /discover & book amazing events/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Featured Events" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Upcoming Events" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Get the Best Event Experience" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    await waitFor(() => expect(services.events.listEvents).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 8, sortBy: "date", order: "asc", startDate: expect.any(String) }),
      expect.any(Object)
    ));
    expect(screen.getAllByRole("link", { name: /book now/i })).toHaveLength(4);
    expect(screen.getByRole("region", { name: "Featured events" }).querySelectorAll("article")).toHaveLength(4);
    expect(screen.getByRole("region", { name: "Upcoming events" }).querySelectorAll("article")).toHaveLength(4);
    expect(screen.getByRole("link", { name: /browse all events/i })).toHaveAttribute("href", "/events");
    expect(screen.getByRole("link", { name: /view calendar/i })).toHaveAttribute("href", "/events");
    expect(screen.getAllByRole("link", { name: /book now/i })[0]).toHaveAttribute("href", `/events/${event.id}`);
  });

  it("renders the EventBook homepage and primary navigation", async () => {
    render(<App />);
    expect(screen.getAllByRole("link", { name: "EventBook home" })).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 1, name: /discover & book amazing events/i })).toBeInTheDocument();
    const mainNavigation = within(screen.getByRole("navigation", { name: "Main navigation" }));
    expect(mainNavigation.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    expect(mainNavigation.getByRole("link", { name: "Events" })).toHaveAttribute("href", "/events");
    expect(mainNavigation.getByRole("link", { name: "About" })).toHaveAttribute("href", "/about");
    expect(mainNavigation.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
    expect(screen.getAllByRole("link", { name: "Search events" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Login" })).not.toHaveLength(0);
    expect(screen.getAllByRole("link", { name: "Register" })).not.toHaveLength(0);
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
  });

  it("submits homepage search using the existing event-search query", async () => {
    render(<App />);
    fireEvent.change(screen.getByRole("searchbox", { name: /search events/i }), {
      target: { value: "jazz venue" },
    });
    fireEvent.click(screen.getByRole("button", { name: /search events/i }));

    expect(await screen.findByRole("heading", { name: /find your next experience/i })).toBeInTheDocument();
    await waitFor(() => expect(services.events.listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "jazz venue" }),
      expect.any(Object)
    ));
  });

  it("cycles through the hero imagery with working arrow controls", () => {
    render(<App />);
    expect(screen.getByAltText("Audience watching a live concert beneath stage lights")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Next hero image" }));
    expect(screen.getByAltText("Crowd gathered for an outdoor music festival")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next hero image" }));
    expect(screen.getByAltText("Live music performance in a packed venue")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next hero image" }));
    expect(screen.getByAltText("Audience watching a live concert beneath stage lights")).toBeInTheDocument();
  });

  it("changes hero imagery every 10 seconds and loops back to the first image", () => {
    vi.useFakeTimers();
    render(<App />);

    expect(screen.getByAltText("Audience watching a live concert beneath stage lights")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(10000));
    expect(screen.getByAltText("Crowd gathered for an outdoor music festival")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(20000));
    expect(screen.getByAltText("Audience watching a live concert beneath stage lights")).toBeInTheDocument();
  });

  it("renders fewer than four API events without duplicating them in the upcoming section", async () => {
    services.events.listEvents.mockResolvedValue({
      events: [event, indieEvent, foodEvent],
      pagination: { page: 1, limit: 8, total: 3, totalPages: 1 },
    });
    render(<App />);

    await screen.findByRole("heading", { name: foodEvent.name });
    expect(screen.getByRole("region", { name: "Featured events" }).querySelectorAll("article")).toHaveLength(3);
    expect(screen.queryByRole("region", { name: "Upcoming events" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /more events are on the way/i })).toBeInTheDocument();
  });

  it("opens mobile navigation with Login and Register actions when logged out", () => {
    render(<App />);
    const menuButton = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(menuButton);

    expect(screen.getByRole("button", { name: "Close navigation" })).toHaveAttribute("aria-expanded", "true");
    const mainNavigation = within(screen.getByRole("navigation", { name: "Main navigation" }));
    expect(mainNavigation.getByRole("link", { name: "Login" })).toHaveAttribute("href", "/login");
    expect(mainNavigation.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register");
  });

  it("routes hero categories into the matching event filters and disables unavailable newsletter signup", async () => {
    render(<App />);
    fireEvent.click(screen.getByRole("link", { name: "Concerts" }));

    expect(await screen.findByRole("heading", { name: /find your next experience/i })).toBeInTheDocument();
    await waitFor(() => expect(services.events.listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: "Music" }),
      expect.any(Object)
    ));

    cleanup();
    render(<App />);
    expect(screen.getByRole("button", { name: /subscribe/i })).toBeDisabled();
  });

  it("shows a not-found page for unknown routes and returns home", async () => {
    renderAt("/unknown-page");
    expect(screen.getByRole("heading", { level: 1, name: "This page is not here yet." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Back to home" }));
    expect(screen.getByRole("heading", { level: 1, name: /discover & book amazing events/i })).toBeInTheDocument();
  });
});

describe("API-backed event discovery", () => {
  it("navigates from the home page to event discovery", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: /browse all events/i }));
    expect(await screen.findByRole("heading", { name: /find your next experience/i })).toBeInTheDocument();
  });

  it("opens the existing ticket booking flow from a featured event", async () => {
    render(<App />);
    fireEvent.click((await screen.findAllByRole("link", { name: /book now/i }))[0]);

    expect(await screen.findByRole("heading", { name: "About this event" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /sign in to continue/i })).toHaveAttribute("href", "/login");
  });

  it("filters event cards by a partial event name through the event API", async () => {
    renderAt("/events");
    fireEvent.change(screen.getByRole("searchbox", { name: /search events/i }), { target: { value: "jazz" } });
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    await waitFor(() => expect(services.events.listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: "jazz" }),
      expect.any(Object)
    ));
    expect(screen.queryByRole("heading", { name: foodEvent.name })).not.toBeInTheDocument();
  });

  it("supports category filtering and pagination from API responses", async () => {
    renderAt("/events");
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: "Music" } });
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: indieEvent.name })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: foodEvent.name })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: "" } });
    expect(await screen.findByText(/page 1 of 2/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /next/i }));
    expect(await screen.findByText(/page 2 of 2/i)).toBeInTheDocument();
    expect(services.events.listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, limit: 20 }),
      expect.any(Object)
    );
  });

  it("combines category and price filters and shows an empty state", async () => {
    renderAt("/events");
    fireEvent.change(screen.getByLabelText(/category/i), { target: { value: "Food" } });
    fireEvent.change(screen.getByLabelText(/maximum price/i), { target: { value: "800" } });
    expect(await screen.findByText(/no events match/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /clear filters/i })).toBeInTheDocument();
    await waitFor(() => expect(services.events.listEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: "Food", maxPrice: 80000 }),
      expect.any(Object)
    ));
  });

  it("opens an event detail and allows ticket quantity selection", async () => {
    renderAt(`/events/${event.id}`);
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    expect(screen.getByLabelText(/ticket quantity/i)).toHaveValue(1);
    expect(screen.getAllByText("₹1,250.00")).toHaveLength(2);
  });

  it("initializes event search from the home-page search URL", async () => {
    renderAt("/events?search=jazz");
    expect(screen.getByRole("searchbox", { name: /search events/i })).toHaveValue("jazz");
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: foodEvent.name })).not.toBeInTheDocument();
  });
});

describe("API-backed accounts and bookings", () => {
  it("renders accessible redesigned sign-in and password visibility controls", () => {
    renderAt("/login");

    expect(screen.getByRole("form", { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /show password/i })).toBeInTheDocument();
  });

  it("shows the homepage immediately after any successful sign-in", async () => {
    renderAt("/login");
    signInAs();

    expect(await screen.findByRole("heading", { name: /discover.*book.*amazing events/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });

  it("renders accessible registration fields and password confirmation", () => {
    renderAt("/register");

    expect(screen.getByRole("form", { name: /create account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/^name$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^email$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password$/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
  });

  it("reserves space after leading icons in sign-in and registration fields", () => {
    const { unmount } = renderAt("/register");

    expect(screen.getByLabelText(/^name$/i)).toHaveClass("form-control-with-icon");
    expect(screen.getByLabelText(/^email$/i)).toHaveClass("form-control-with-icon");
    unmount();

    renderAt("/login");
    expect(screen.getByLabelText(/^email$/i)).toHaveClass("form-control-with-icon");
    expect(screen.getByLabelText(/^password$/i)).toHaveClass("form-control-with-icon");
  });

  it("shows client-side login validation without submitting invalid credentials", async () => {
    renderAt("/login");
    fireEvent.click(screen.getByRole("button", { name: /sign in/i }));
    expect(await screen.findByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(services.auth.login).not.toHaveBeenCalled();
  });

  it("rejects mismatched registration passwords", async () => {
    renderAt("/register");
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "Taylor Example" } });
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "password123" } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "different123" } });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(services.auth.register).not.toHaveBeenCalled();
  });

  it("registers through the backend and signs the new user in automatically", async () => {
    renderAt("/register");
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "Taylor Example" } });
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "private-password" } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "private-password" } });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
    expect(services.auth.register).toHaveBeenCalledWith({
      name: "Taylor Example",
      email: user.email,
      password: "private-password",
    });
    expect(services.auth.register.mock.calls[0][0]).not.toHaveProperty("role");
    expect(sessionStorage.getItem("eventbook.authToken")).toBe("jwt-user");
  });

  it("redirects unauthenticated users from protected pages to login", async () => {
    renderAt("/my-bookings");
    expect(await screen.findByRole("heading", { name: /sign in to eventbook/i })).toBeInTheDocument();
    expect(screen.getByText(/sign in to view your bookings/i)).toBeInTheDocument();
  });

  it("keeps cancelled bookings visible after backend sign-in", async () => {
    renderAt("/login");
    signInAs();
    await openMyBookingsAfterSignIn();
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
    expect(await screen.findByText(/cancelled/i)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /view details/i })).toHaveLength(2);
    expect(services.bookings.listMyBookings).toHaveBeenCalledWith(
      { page: 1, limit: 20 },
      expect.any(Object)
    );
  });

  it("opens Razorpay checkout instead of creating a confirmed booking directly", async () => {
    renderAt("/login");
    signInAs();
    await openMyBookingsAfterSignIn();
    await screen.findByRole("heading", { name: /my bookings/i });
    fireEvent.click(screen.getAllByRole("link", { name: /browse events/i })[0]);
    fireEvent.click(await screen.findByRole("link", { name: event.name }));
    fireEvent.change(await screen.findByLabelText(/ticket quantity/i), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /continue booking/i }));
    expect(await screen.findByRole("heading", { level: 1, name: "Razorpay Test Checkout" })).toBeInTheDocument();
    expect(screen.queryByLabelText(/demo upi id/i)).not.toBeInTheDocument();
    expect(screen.getByText(/success@razorpay/i)).toBeInTheDocument();
    expect(screen.getByText(/failure@razorpay/i)).toBeInTheDocument();
    expect(screen.getByText(/may reject razorpay test qr codes/i)).toBeInTheDocument();
    expect(services.bookings.createBooking).not.toHaveBeenCalled();
  });

  it("limits checkout quantity to the user's remaining tickets for the event", async () => {
    sessionStorage.setItem("eventbook.authToken", "test-token");
    services.auth.getCurrentUser.mockResolvedValue(user);
    services.bookings.getTicketAllowance.mockResolvedValue({
      activeTickets: 7,
      remainingTickets: 3,
      maximumTickets: 10,
    });
    renderAt(`/checkout/${event.id}?tickets=4`);

    expect(await screen.findByRole("heading", { name: /razorpay test checkout/i })).toBeInTheDocument();
    expect(await screen.findByText(/3 tickets remaining for this event/i)).toBeInTheDocument();
    const quantity = screen.getByLabelText(/ticket quantity/i);
    expect(quantity).toHaveAttribute("max", "3");
    fireEvent.change(quantity, { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: /pay securely with razorpay/i }));
    expect(await screen.findByText(/you can book 3 remaining tickets for this event/i)).toBeInTheDocument();
    expect(services.payments.createPaymentCheckout).not.toHaveBeenCalled();
  });

  it("loads the Razorpay Test checkout and submits the verification callback", async () => {
    sessionStorage.setItem("eventbook.authToken", "test-token");
    services.auth.getCurrentUser.mockResolvedValue(user);
    window.Razorpay = vi.fn(function MockRazorpay(options) {
      this.on = vi.fn();
      this.open = vi.fn(() => {
        options.handler({
          razorpay_order_id: "order_mock_1",
          razorpay_payment_id: "pay_mock_1",
          razorpay_signature: "mock-signature",
        });
      });
    });
    renderAt(`/checkout/${event.id}?tickets=2`);
    expect(await screen.findByRole("heading", { name: /razorpay test checkout/i })).toBeInTheDocument();
    expect(await screen.findByText(/10 tickets remaining for this event/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /pay securely with razorpay/i }));
    await waitFor(() => expect(services.payments.createPaymentCheckout).toHaveBeenCalled());
    await waitFor(() => expect(services.payments.verifyPayment).toHaveBeenCalled());
    expect(services.payments.verifyPayment).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439017",
      expect.objectContaining({
        razorpay_order_id: "order_mock_1",
        razorpay_payment_id: "pay_mock_1",
        razorpay_signature: "mock-signature",
      })
    );
  });

  it("refreshes a pending Razorpay payment status until the booking is confirmed", async () => {
    sessionStorage.setItem("eventbook.authToken", "test-token");
    services.auth.getCurrentUser.mockResolvedValue(user);
    services.payments.getPayment
      .mockResolvedValueOnce({
        payment: {
          id: "507f1f77bcf86cd799439017",
          paymentId: "507f1f77bcf86cd799439017",
          amount: 250000,
          status: "PENDING",
          expiresAt: "2030-01-08T19:15:00.000Z",
        },
        booking: confirmedBooking,
      })
      .mockResolvedValueOnce({
        payment: {
          id: "507f1f77bcf86cd799439017",
          paymentId: "507f1f77bcf86cd799439017",
          amount: 250000,
          status: "SUCCESS",
          providerPaymentId: "pay_mock_1",
        },
        booking: confirmedBooking,
      });

    renderAt("/payment/success/507f1f77bcf86cd799439017");
    expect(await screen.findByRole("heading", { name: /payment pending/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /refresh payment status/i }));

    expect(await screen.findByRole("heading", { name: /booking confirmed/i })).toBeInTheDocument();
    expect(screen.getByText(/Razorpay payment: pay_mock_1/i)).toBeInTheDocument();
  });

  it("shows booking details and hides cancellation for a cancelled booking", async () => {
    renderAt("/login");
    signInAs();
    await openMyBookingsAfterSignIn();
    await screen.findByRole("heading", { name: /my bookings/i });
    fireEvent.click(await screen.findByRole("link", { name: new RegExp(`view details for ${foodEvent.name}`, "i") }));
    expect(await screen.findByRole("heading", { name: /booking details/i })).toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
    expect(screen.getByText(user.email)).toBeInTheDocument();
    expect(screen.getByText(/confirmation and cancellation emails/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it("confirms cancellation through the API and keeps the booking in history", async () => {
    renderAt("/login");
    signInAs();
    await openMyBookingsAfterSignIn();
    await screen.findByRole("heading", { name: /my bookings/i });
    fireEvent.click(await screen.findByRole("button", { name: /cancel booking/i }));
    expect(screen.getByRole("dialog", { name: /confirm cancellation/i })).toBeInTheDocument();
    expect(services.bookings.cancelBooking).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /confirm cancellation/i }));
    expect(await screen.findByText(/booking cancelled\. it remains in your history/i)).toBeInTheDocument();
    expect(services.bookings.cancelBooking).toHaveBeenCalledWith(confirmedBooking.id);
    expect(screen.getAllByText("cancelled", { exact: true }).length).toBeGreaterThan(0);
    expect(await screen.findByRole("link", { name: `View details for ${event.name}` })).toBeInTheDocument();
  });
});

describe("API-backed administration", () => {
  it("renders the enhanced admin shell and operational navigation", async () => {
    renderAt("/login");
    signInAs(admin.email);

    expect(await screen.findByRole("heading", { name: /admin dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /admin navigation/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /manage events/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /add new event/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /seat management/i })).toBeInTheDocument();
  });

  it("keeps the desktop admin sidebar fixed while reserving workspace space", async () => {
    renderAt("/login");
    signInAs(admin.email);

    await screen.findByRole("heading", { name: /admin dashboard/i });
    const sidebar = screen.getByRole("complementary");
    const workspace = sidebar.nextElementSibling;

    expect(sidebar).toHaveClass("fixed", "lg:left-0", "lg:top-0", "lg:h-screen");
    expect(workspace).toHaveClass("lg:ml-72");
  });

  it("activates only the matching event sidebar route", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    window.history.pushState({}, "", "/admin/events/new");
    fireEvent.popState(window);

    await screen.findByRole("heading", { name: /create event/i });
    const navigation = within(screen.getByRole("navigation", { name: /admin navigation/i }));
    expect(navigation.getByRole("link", { name: "Manage Events" })).not.toHaveClass("bg-violet-600");
    expect(navigation.getByRole("link", { name: "Add New Event" })).toHaveClass("bg-violet-600");
  });

  it("shows page numbers and navigates event pages in admin event management", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });

    window.history.pushState({}, "", "/admin/events");
    fireEvent.popState(window);

    expect(await screen.findByRole("heading", { name: /manage events/i })).toBeInTheDocument();
    expect(await screen.findByText("Page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(await screen.findByText("Community Gathering 18")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("opens and closes the mobile admin navigation from the active hamburger button", async () => {
    renderAt("/login");
    signInAs(admin.email);

    await screen.findByRole("heading", { name: /admin dashboard/i });
    const openButton = screen.getByRole("button", { name: "Open admin navigation" });
    expect(openButton).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(openButton);

    expect(openButton).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("complementary")).toHaveClass("translate-x-0");
    fireEvent.click(openButton);

    expect(openButton).toHaveAttribute("aria-expanded", "false");
  });

  it("collapses and expands the desktop admin sidebar with the hamburger", async () => {
    renderAt("/login");
    signInAs(admin.email);

    await screen.findByRole("heading", { name: /admin dashboard/i });
    const sidebar = screen.getByRole("complementary");
    const toggle = screen.getByRole("button", { name: "Collapse admin sidebar" });

    fireEvent.click(toggle);
    expect(sidebar).toHaveClass("lg:w-20");
    expect(sidebar).not.toHaveClass("lg:w-72");
    expect(sidebar.parentElement.children[1]).toHaveClass("lg:ml-20");

    const expand = screen.getByRole("button", { name: "Expand admin sidebar" });
    fireEvent.click(expand);
    expect(sidebar).toHaveClass("lg:w-72");
    expect(sidebar.parentElement.children[1]).toHaveClass("lg:ml-72");
  });

  it("preserves the desktop sidebar collapse state across admin routes", async () => {
    renderAt("/login");
    signInAs(admin.email);

    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.click(screen.getByRole("button", { name: "Collapse admin sidebar" }));

    window.history.pushState({}, "", "/admin/users");
    fireEvent.popState(window);

    await screen.findByRole("heading", { name: /user management/i });
    expect(screen.getByRole("complementary")).toHaveClass("lg:w-20");
    expect(screen.getByRole("button", { name: "Expand admin sidebar" })).toBeInTheDocument();
  });

  it("allows an administrator account to open event management", async () => {
    renderAt("/login");
    signInAs(admin.email);
    expect(await screen.findByRole("heading", { name: /admin dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /create event/i })).toBeInTheDocument();
    expect(screen.getByText(/does not provide an archived-event count/i)).toBeInTheDocument();
  });

  it("renders a create-event form for an administrator", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.click(screen.getByRole("link", { name: /create event/i }));
    expect(screen.getByRole("heading", { name: /create event/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/event name/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save event/i })).toBeInTheDocument();
  });

  it("creates an event using backend-compatible paise payloads", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.click(screen.getByRole("link", { name: /create event/i }));
    const generatedCode = screen.getByLabelText(/event code/i);
    expect(generatedCode).toHaveAttribute("readonly");
    expect(generatedCode.value).toMatch(/^EVT-[A-Z0-9-]+$/);
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: "Test Garden Concert" } });
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: "A small outdoor concert." } });
    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: "Garden Hall" } });
    fireEvent.change(screen.getByLabelText(/date and time/i), { target: { value: "2030-04-15T18:00" } });
    fireEvent.change(screen.getByLabelText(/ticket price/i), { target: { value: "42.50" } });
    fireEvent.change(screen.getByLabelText(/total seats/i), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: /save event/i }));
    await screen.findByRole("heading", { name: /admin dashboard/i });
    expect(services.events.createEvent).toHaveBeenCalledWith(expect.objectContaining({
      eventCode: expect.stringMatching(/^EVT-[A-Z0-9-]+$/),
      price: 4250,
      totalSeats: 100,
    }));
  });

  it("searches for an image and keeps the admin image field URL-based", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.click(screen.getByRole("link", { name: /create event/i }));
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: "Cricket Championship" } });
    fireEvent.change(screen.getByLabelText(/^category$/i), { target: { value: "Sports" } });
    fireEvent.click(screen.getByRole("button", { name: /find matching image/i }));
    await waitFor(() => expect(services.events.searchEventImage).toHaveBeenCalledWith(expect.objectContaining({
      name: "Cricket Championship",
      category: "Sports",
    })));
    const imageUrl = await screen.findByLabelText(/image url/i);
    expect(imageUrl).toHaveValue("");
    expect(screen.queryByLabelText(/event image$/i)).not.toBeInTheDocument();
    expect(screen.getByText(/category fallback selected/i)).toBeInTheDocument();
  });

  it("validates HTTPS image URLs, previews valid input, and submits the URL", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.click(screen.getByRole("link", { name: /create event/i }));
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: "Cricket Championship" } });
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: "A cricket event." } });
    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: "Central Stadium" } });
    fireEvent.change(screen.getByLabelText(/date and time/i), { target: { value: "2030-04-15T18:00" } });
    fireEvent.change(screen.getByLabelText(/ticket price/i), { target: { value: "42.50" } });
    fireEvent.change(screen.getByLabelText(/total seats/i), { target: { value: "100" } });

    const imageUrl = screen.getByLabelText(/image url/i);
    fireEvent.change(imageUrl, { target: { value: "http://images.example.test/cricket.jpg" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/valid https image url/i);
    fireEvent.click(screen.getByRole("button", { name: /save event/i }));
    expect(services.events.createEvent).not.toHaveBeenCalled();

    fireEvent.change(imageUrl, { target: { value: "https://images.example.test/cricket.jpg" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: /cricket championship/i })).toHaveAttribute(
      "src",
      "https://images.example.test/cricket.jpg"
    );
    fireEvent.click(screen.getByRole("button", { name: /save event/i }));

    await screen.findByRole("heading", { name: /admin dashboard/i });
    expect(services.events.createEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: "https://images.example.test/cricket.jpg",
      })
    );
    expect(services.events.createEvent.mock.calls[0][0]).not.toHaveProperty("imagePublicId");
  });

  it("updates an event using only backend-allowed mutable fields", async () => {
    renderAt("/login");
    signInAs(admin.email);
    await screen.findByRole("heading", { name: /admin dashboard/i });
    fireEvent.click((await screen.findAllByRole("link", { name: "Edit" }))[0]);
    fireEvent.change(await screen.findByLabelText(/event name/i), { target: { value: "Rooftop Jazz Reimagined" } });
    fireEvent.click(screen.getByRole("button", { name: /save event/i }));
    await screen.findByRole("heading", { name: /admin dashboard/i });
    expect(services.events.updateEvent).toHaveBeenCalledWith(event.id, expect.objectContaining({
      name: "Rooftop Jazz Reimagined",
      price: event.price,
    }));
    expect(services.events.updateEvent.mock.calls[0][1]).not.toHaveProperty("eventCode");
    expect(services.events.updateEvent.mock.calls[0][1]).not.toHaveProperty("totalSeats");
  });

  it("prevents a regular user from accessing the admin dashboard", async () => {
    renderAt("/login");
    signInAs();
    await openMyBookingsAfterSignIn();
    await screen.findByRole("heading", { name: /my bookings/i });
    window.history.pushState({}, "", "/admin");
    fireEvent.popState(window);
    expect(await screen.findByText(/administrator access/i)).toBeInTheDocument();
  });

  it("keeps unknown routes useful and accessible", () => {
    renderAt("/not-a-route");
    expect(screen.getByRole("heading", { name: "This page is not here yet." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to home" })).toBeInTheDocument();
  });
});
