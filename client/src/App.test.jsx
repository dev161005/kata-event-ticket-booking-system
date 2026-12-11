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
  },
}));

vi.mock("./services/authService.js", () => services.auth);
vi.mock("./services/eventService.js", () => services.events);
vi.mock("./services/bookingService.js", () => services.bookings);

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

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

beforeEach(() => {
  window.history.replaceState({}, "", "/");
  sessionStorage.clear();
  vi.clearAllMocks();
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
  services.auth.register.mockResolvedValue(user);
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
});

describe("application shell", () => {
  it("renders the EventBook homepage and primary navigation", async () => {
    render(<App />);

    expect(screen.getByRole("link", { name: "EventBook home" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: /make room for moments that matter/i })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /main/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
  });

  it("shows a not-found page for unknown routes and returns home", async () => {
    renderAt("/unknown-page");
    expect(screen.getByRole("heading", { level: 1, name: "This page is not here yet." })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("link", { name: "Back to home" }));
    expect(screen.getByRole("heading", { level: 1, name: /make room for moments that matter/i })).toBeInTheDocument();
  });
});

describe("API-backed event discovery", () => {
  it("navigates from the home page to event discovery", async () => {
    render(<App />);
    expect(await screen.findByRole("heading", { name: event.name })).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("link", { name: /browse events/i })[0]);
    expect(await screen.findByRole("heading", { name: /find your next experience/i })).toBeInTheDocument();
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

  it("registers through the backend without accepting a client-selected role", async () => {
    renderAt("/register");
    fireEvent.change(screen.getByLabelText(/^name$/i), { target: { value: "Taylor Example" } });
    fireEvent.change(screen.getByLabelText(/^email$/i), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText(/^password$/i), { target: { value: "private-password" } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "private-password" } });
    fireEvent.click(screen.getByRole("button", { name: /create account/i }));
    expect(await screen.findByText(/your account has been created/i)).toBeInTheDocument();
    expect(services.auth.register).toHaveBeenCalledWith({
      name: "Taylor Example",
      email: user.email,
      password: "private-password",
    });
    expect(services.auth.register.mock.calls[0][0]).not.toHaveProperty("role");
    expect(sessionStorage.getItem("eventbook.authToken")).toBeNull();
  });

  it("redirects unauthenticated users from protected pages to login", async () => {
    renderAt("/my-bookings");
    expect(await screen.findByRole("heading", { name: /sign in to eventbook/i })).toBeInTheDocument();
    expect(screen.getByText(/sign in to view your bookings/i)).toBeInTheDocument();
  });

  it("keeps cancelled bookings visible after backend sign-in", async () => {
    renderAt("/login");
    signInAs();
    expect(await screen.findByRole("heading", { name: /my bookings/i })).toBeInTheDocument();
    expect(await screen.findByText(/cancelled/i)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /view details/i })).toHaveLength(2);
    expect(services.bookings.listMyBookings).toHaveBeenCalledWith(
      { page: 1, limit: 20 },
      expect.any(Object)
    );
  });

  it("creates a booking only after the backend accepts it", async () => {
    renderAt("/login");
    signInAs();
    await screen.findByRole("heading", { name: /my bookings/i });
    fireEvent.click(screen.getAllByRole("link", { name: /browse events/i })[0]);
    fireEvent.click(await screen.findByRole("link", { name: event.name }));
    fireEvent.change(await screen.findByLabelText(/ticket quantity/i), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /book tickets/i }));
    expect(await screen.findByRole("heading", { name: /booking details/i })).toBeInTheDocument();
    expect(services.bookings.createBooking).toHaveBeenCalledWith(event.id, 2);
    expect(screen.getByText("₹2,500.00")).toBeInTheDocument();
  });

  it("shows booking details and hides cancellation for a cancelled booking", async () => {
    renderAt("/login");
    signInAs();
    await screen.findByRole("heading", { name: /my bookings/i });
    fireEvent.click(await screen.findByRole("link", { name: new RegExp(`view details for ${foodEvent.name}`, "i") }));
    expect(await screen.findByRole("heading", { name: /booking details/i })).toBeInTheDocument();
    expect(screen.getByText(/cancelled/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /cancel booking/i })).not.toBeInTheDocument();
  });

  it("confirms cancellation through the API and keeps the booking in history", async () => {
    renderAt("/login");
    signInAs();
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
    fireEvent.change(screen.getByLabelText(/event code/i), { target: { value: "TEST-2030" } });
    fireEvent.change(screen.getByLabelText(/event name/i), { target: { value: "Test Garden Concert" } });
    fireEvent.change(screen.getByLabelText(/description/i), { target: { value: "A small outdoor concert." } });
    fireEvent.change(screen.getByLabelText(/venue/i), { target: { value: "Garden Hall" } });
    fireEvent.change(screen.getByLabelText(/date and time/i), { target: { value: "2030-04-15T18:00" } });
    fireEvent.change(screen.getByLabelText(/ticket price/i), { target: { value: "42.50" } });
    fireEvent.change(screen.getByLabelText(/total seats/i), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: /save event/i }));
    await screen.findByRole("heading", { name: /admin dashboard/i });
    expect(services.events.createEvent).toHaveBeenCalledWith(expect.objectContaining({
      eventCode: "TEST-2030",
      price: 4250,
      totalSeats: 100,
    }));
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
