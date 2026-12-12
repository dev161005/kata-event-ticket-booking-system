import mongoose from "mongoose";
import {
  getAdminDashboardStats,
  getAdminUserDetails,
  listAdminBookings,
  listAdminUsers,
} from "../services/admin.service.js";

function parsePagination(query) {
  const page = Number(query.page || 1);
  const limit = Number(query.limit || 20);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return null;
  }
  return { page, limit };
}

function respondError(res, status, message) {
  return res.status(status).json({ success: false, message });
}

export async function dashboardStats(_req, res) {
  try {
    return res.status(200).json({
      success: true,
      ...(await getAdminDashboardStats()),
    });
  } catch (error) {
    console.error(`Admin dashboard retrieval failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to load dashboard statistics");
  }
}

export async function listUsers(req, res) {
  const pagination = parsePagination(req.query);
  if (!pagination) return respondError(res, 400, "Invalid pagination values");
  const status = typeof req.query.status === "string" ? req.query.status.trim().toLowerCase() : "";
  if (status && !["all", "active", "inactive"].includes(status)) {
    return respondError(res, 400, "Invalid status filter");
  }
  try {
    const result = await listAdminUsers({
      ...pagination,
      search: typeof req.query.search === "string" ? req.query.search : "",
      status,
      startDate: typeof req.query.startDate === "string" ? req.query.startDate : "",
      endDate: typeof req.query.endDate === "string" ? req.query.endDate : "",
    });
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error(`Admin user listing failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to load users");
  }
}

export async function getUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return respondError(res, 400, "Invalid user ID");
  }
  try {
    const result = await getAdminUserDetails(req.params.id);
    if (!result) return respondError(res, 404, "User not found");
    return res.status(200).json({ success: true, ...result });
  } catch (error) {
    console.error(`Admin user retrieval failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to load user details");
  }
}

export async function listBookings(req, res) {
  const pagination = parsePagination(req.query);
  if (!pagination) return respondError(res, 400, "Invalid pagination values");
  try {
    return res.status(200).json({
      success: true,
      ...(await listAdminBookings(pagination)),
    });
  } catch (error) {
    console.error(`Admin booking listing failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Unable to load bookings");
  }
}
