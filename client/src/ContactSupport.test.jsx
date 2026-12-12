import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const contactMocks = vi.hoisted(() => ({
  getContactConfig: vi.fn(),
  submitContactMessage: vi.fn(),
  listContactMessages: vi.fn(),
  getContactMessage: vi.fn(),
  updateContactMessageStatus: vi.fn(),
}));

vi.mock("./services/contactService.js", () => contactMocks);
vi.mock("./context/AuthContext.jsx", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

import AboutPage from "./pages/AboutPage.jsx";
import ContactPage from "./pages/ContactPage.jsx";
import AdminContactMessagesPage from "./pages/AdminContactMessagesPage.jsx";

beforeEach(() => {
  contactMocks.getContactConfig.mockResolvedValue({
    supportEmail: "devchaniyara05@gmail.com",
    supportHours: "",
    businessLocation: "",
  });
  contactMocks.submitContactMessage.mockResolvedValue({
    success: true,
    referenceNumber: "EB-CNT-TEST-123",
  });
  contactMocks.listContactMessages.mockResolvedValue({
    messages: [
      {
        id: "507f1f77bcf86cd799439011",
        referenceNumber: "EB-CNT-TEST-123",
        name: "Asha Example",
        email: "asha@example.test",
        subject: "Booking Issue",
        status: "NEW",
        emailStatus: "PENDING",
        createdAt: "2026-12-12T10:00:00.000Z",
        message: "My booking needs help.",
      },
    ],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  contactMocks.getContactMessage.mockResolvedValue({
    message: {
      id: "507f1f77bcf86cd799439011",
      referenceNumber: "EB-CNT-TEST-123",
      name: "Asha Example",
      email: "asha@example.test",
      subject: "Booking Issue",
      bookingReference: "507f1f77bcf86cd799439012",
      status: "NEW",
      message: "My booking needs help.",
      createdAt: "2026-12-12T10:00:00.000Z",
      remarks: [],
    },
  });
  contactMocks.updateContactMessageStatus.mockResolvedValue({
    message: {
      id: "507f1f77bcf86cd799439011",
      status: "RESOLVED",
    },
  });
});

afterEach(cleanup);

describe("Phase 16 support pages", () => {
  it("renders the About page and key content", () => {
    render(<MemoryRouter><AboutPage /></MemoryRouter>);
    expect(screen.getByRole("heading", { name: "Discover Experiences. Create Memories." })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Browse Events/i })).toHaveAttribute("href", "/events");
    expect(screen.getByText("Why Choose EventBook?")).toBeInTheDocument();
  });

  it("validates and submits the contact form", async () => {
    render(<MemoryRouter><ContactPage /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /Send request/i }));
    expect(await screen.findByText("Full name is required.")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "Asha Example" } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: "asha@example.test" } });
    fireEvent.change(screen.getByLabelText(/Subject/i), { target: { value: "Booking Issue" } });
    fireEvent.change(screen.getByLabelText(/Message/i), { target: { value: "Please review my booking status." } });
    fireEvent.click(screen.getByRole("button", { name: /Send request/i }));

    expect(await screen.findByText(/EB-CNT-TEST-123/)).toBeInTheDocument();
    expect(contactMocks.submitContactMessage).toHaveBeenCalledWith(expect.objectContaining({
      email: "asha@example.test",
      subject: "Booking Issue",
    }));
  });

  it("shows an API failure without clearing entered form data", async () => {
    contactMocks.submitContactMessage.mockRejectedValueOnce({
      response: { data: { message: "Support service unavailable" } },
    });
    render(<MemoryRouter><ContactPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: "Asha Example" } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: "asha@example.test" } });
    fireEvent.change(screen.getByLabelText(/Subject/i), { target: { value: "Payment Issue" } });
    fireEvent.change(screen.getByLabelText(/Message/i), { target: { value: "Please review my payment status." } });
    fireEvent.click(screen.getByRole("button", { name: /Send request/i }));

    expect(await screen.findByText("Support service unavailable")).toBeInTheDocument();
    expect(screen.getByLabelText(/Message/i)).toHaveValue("Please review my payment status.");
  });

  it("opens FAQ answers accessibly", () => {
    render(<MemoryRouter><ContactPage /></MemoryRouter>);
    const question = screen.getByRole("button", { name: /How do I receive my digital ticket/i });
    fireEvent.click(question);
    expect(question).toHaveAttribute("aria-expanded", "true");
  });

  it("lists and updates an admin support message", async () => {
    render(<MemoryRouter><AdminContactMessagesPage /></MemoryRouter>);
    expect(await screen.findByText("EB-CNT-TEST-123")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /View EB-CNT-TEST-123/i }));
    await waitFor(() => expect(screen.getByText("My booking needs help.")).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText(/Support status/i), { target: { value: "RESOLVED" } });
    fireEvent.change(screen.getByLabelText(/Reply to Customer/i), {
      target: { value: "We have resolved this booking issue." },
    });
    expect(screen.getByText("1964 characters remaining")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Update" }));
    await waitFor(() => expect(contactMocks.updateContactMessageStatus).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439011",
      "RESOLVED",
      "We have resolved this booking issue."
    ));
  });
});
