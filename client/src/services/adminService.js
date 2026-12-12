import api from "./api.js";

export async function getDashboardStats() {
  const response = await api.get("/admin/dashboard/stats");
  return response.data;
}

export async function listAdminBookings(params = {}) {
  const response = await api.get("/admin/bookings", { params });
  return response.data;
}

export async function listAdminUsers(params = {}) {
  const response = await api.get("/admin/users", { params });
  return response.data;
}

export async function getAdminUserDetails(id) {
  const response = await api.get(`/admin/users/${id}`);
  return response.data;
}
