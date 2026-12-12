import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const adminService = vi.hoisted(() => ({
  getDashboardStats: vi.fn(),
  listAdminUsers: vi.fn(),
  getAdminUserDetails: vi.fn(),
  listAdminBookings: vi.fn(),
}));

vi.mock("../services/adminService.js", () => adminService);

import AdminDashboardPage from "./AdminDashboardPage.jsx";
import AdminUsersPage from "./AdminUsersPage.jsx";

beforeEach(() => {
  adminService.getDashboardStats.mockResolvedValue({
    totalEvents: 12,
    totalBookings: 34,
    totalUsers: 56,
    totalRevenue: 1250000,
    recentBookings: [{
      id: "booking-1",
      userName: "Asha Patel",
      eventName: "Live Concert",
      bookingDate: "2026-12-12T10:00:00.000Z",
      tickets: 2,
      amount: 100000,
      status: "confirmed",
    }],
  });
  adminService.listAdminUsers.mockResolvedValue({
    users: [{
      id: "507f1f77bcf86cd799439011",
      name: "Asha Patel",
      email: "asha@example.test",
      joinedDate: "2026-12-01T10:00:00.000Z",
      status: "active",
      totalBookings: 3,
      totalTickets: 5,
      totalSpent: 250000,
    }],
    pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
});

afterEach(cleanup);

describe("Phase 18 admin pages", () => {
  it("renders real dashboard metrics and recent bookings", async () => {
    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("12")).toBeInTheDocument();
    expect(screen.getByText("34")).toBeInTheDocument();
    expect(screen.getByText("56")).toBeInTheDocument();
    expect(screen.getByText("₹12,500.00")).toBeInTheDocument();
    expect(screen.getByText("Asha Patel")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /view all/i })).toHaveAttribute("href", "/admin/bookings");
  });

  it("renders customer users and their database metrics", async () => {
    render(
      <MemoryRouter>
        <AdminUsersPage />
      </MemoryRouter>
    );

    expect(await screen.findByText("Asha Patel")).toBeInTheDocument();
    expect(screen.getByText("asha@example.test")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(screen.getByText("₹2,500.00")).toBeInTheDocument();
  });

  it("shows dashboard loading and error states", async () => {
    adminService.getDashboardStats.mockRejectedValueOnce({
      response: { data: { message: "Unable to load dashboard statistics" } },
    });
    render(
      <MemoryRouter>
        <AdminDashboardPage />
      </MemoryRouter>
    );

    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to load dashboard statistics");
  });
});
