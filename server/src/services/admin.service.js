import mongoose from "mongoose";
import Booking from "../models/booking.model.js";
import Event from "../models/event.model.js";
import Payment from "../models/payment.model.js";
import User from "../models/user.model.js";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function getAdminDashboardStats() {
  const [totalEvents, totalBookings, totalUsers, recentBookings, revenue] =
    await Promise.all([
      Event.countDocuments({ isArchived: false }),
      Booking.aggregate([
        { $match: { status: "confirmed" } },
        { $group: { _id: null, totalTickets: { $sum: "$tickets" } } },
      ]),
      User.countDocuments({ role: "user" }),
      Booking.find({ status: { $nin: ["failed", "expired"] } })
        .sort({ bookingDate: -1, createdAt: -1 })
        .limit(8)
        .populate("user", "name email")
        .populate("event", "name eventDate")
        .lean(),
      Payment.aggregate([
        { $match: { status: "SUCCESS" } },
        {
          $lookup: {
            from: "bookings",
            localField: "booking",
            foreignField: "_id",
            as: "bookingDetails",
          },
        },
        { $unwind: "$bookingDetails" },
        { $match: { "bookingDetails.status": { $ne: "cancelled" } } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

  return {
    totalEvents,
    totalBookings: totalBookings[0]?.totalTickets || 0,
    totalUsers,
    totalRevenue: revenue[0]?.total || 0,
    recentBookings: recentBookings.map((booking) => ({
      id: booking._id.toString(),
      userName: booking.user?.name || "Unknown customer",
      userEmail: booking.user?.email || null,
      eventName: booking.event?.name || "Unknown event",
      eventDate: booking.event?.eventDate || null,
      bookingDate: booking.bookingDate || booking.createdAt,
      tickets: booking.tickets,
      amount: booking.totalPrice,
      status: booking.status,
    })),
  };
}

export async function listAdminUsers({
  page = 1,
  limit = 20,
  search = "",
  status = "",
  startDate = "",
  endDate = "",
}) {
  const match = { role: "user" };
  if (search.trim()) {
    const term = escapeRegex(search.trim());
    match.$or = [
      { name: { $regex: term, $options: "i" } },
      { email: { $regex: term, $options: "i" } },
    ];
  }
  if (status && status !== "all") {
    if (status === "inactive") match._id = { $in: [] };
  }
  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (start || end) {
    match.createdAt = {};
    if (start) match.createdAt.$gte = start;
    if (end) {
      const endOfDay = new Date(end);
      endOfDay.setHours(23, 59, 59, 999);
      match.createdAt.$lte = endOfDay;
    }
  }

  const pipeline = [
    { $match: match },
    { $sort: { createdAt: -1 } },
    {
      $facet: {
        users: [
          { $skip: (page - 1) * limit },
          { $limit: limit },
          {
            $lookup: {
              from: "bookings",
              localField: "_id",
              foreignField: "user",
              as: "bookings",
            },
          },
          {
            $lookup: {
              from: "payments",
              localField: "_id",
              foreignField: "user",
              as: "payments",
            },
          },
          {
            $addFields: {
              usableBookings: {
                $filter: {
                  input: "$bookings",
                  as: "booking",
                  cond: { $not: [{ $in: ["$$booking.status", ["failed", "expired"]] }] },
                },
              },
              cancelledBookingIds: {
                $map: {
                  input: {
                    $filter: {
                      input: "$bookings",
                      as: "booking",
                      cond: { $eq: ["$$booking.status", "cancelled"] },
                    },
                  },
                  as: "cancelled",
                  in: "$$cancelled._id",
                },
              },
            },
          },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              createdAt: 1,
              totalBookings: { $size: "$usableBookings" },
              totalTickets: {
                $sum: {
                  $map: {
                    input: {
                      $filter: {
                        input: "$usableBookings",
                        as: "booking",
                        cond: { $eq: ["$$booking.status", "confirmed"] },
                      },
                    },
                    as: "confirmed",
                    in: "$$confirmed.tickets",
                  },
                },
              },
              successfulPayments: {
                $filter: {
                  input: "$payments",
                  as: "payment",
                  cond: {
                    $and: [
                      { $eq: ["$$payment.status", "SUCCESS"] },
                      { $not: [{ $in: ["$$payment.booking", "$cancelledBookingIds"] }] },
                    ],
                  },
                },
              },
            },
          },
          {
            $project: {
              id: { $toString: "$_id" },
              name: 1,
              email: 1,
              phone: null,
              joinedDate: "$createdAt",
              status: { $literal: "active" },
              totalBookings: 1,
              totalTickets: 1,
              totalSpent: {
                $sum: "$successfulPayments.amount",
              },
              _id: 0,
            },
          },
        ],
        metadata: [{ $count: "total" }],
      },
    },
  ];

  const [result] = await User.aggregate(pipeline);
  const total = result.metadata[0]?.total || 0;
  return {
    users: result.users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getAdminUserDetails(id) {
  const user = await User.findOne({ _id: id, role: "user" })
    .select("_id name email createdAt")
    .lean();
  if (!user) return null;

  const [bookings, payments] = await Promise.all([
    Booking.find({ user: id })
      .populate("event", "name eventDate")
      .sort({ bookingDate: -1, createdAt: -1 })
      .limit(20)
      .lean(),
    Payment.find({ user: id }).lean(),
  ]);

  const relevant = bookings.filter(
    (booking) => !["failed", "expired"].includes(booking.status)
  );
  const cancelledIds = new Set(
    bookings
      .filter((booking) => booking.status === "cancelled")
      .map((booking) => booking._id.toString())
  );
  const successfulPaymentAmount = payments
    .filter(
      (payment) =>
        payment.status === "SUCCESS" &&
        !cancelledIds.has(payment.booking?.toString())
    )
    .reduce((sum, payment) => sum + payment.amount, 0);

  const confirmed = bookings.filter(
    (booking) => booking.status === "confirmed"
  );
  const bookingStats = {
    totalBookings: relevant.length,
    totalTickets: confirmed.reduce(
      (sum, booking) => sum + booking.tickets,
      0
    ),
    totalSpent: successfulPaymentAmount,
    cancelledBookings: bookings.filter(
      (booking) => booking.status === "cancelled"
    ).length,
  };

  return {
    profile: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      phone: null,
      joinedDate: user.createdAt,
      status: "active",
    },
    bookingStats,
    recentBookings: bookings.map((booking) => ({
      id: booking._id.toString(),
      bookingReference: `EB-${booking._id.toString().slice(-8).toUpperCase()}`,
      eventName: booking.event?.name || "Unknown event",
      eventDate: booking.event?.eventDate || null,
      tickets: booking.tickets,
      totalAmount: booking.totalPrice,
      bookingStatus: booking.status,
      paymentStatus:
        payments.find(
          (payment) => payment.booking?.toString() === booking._id.toString()
        )?.status || null,
    })),
  };
}

export async function listAdminBookings({ page = 1, limit = 20 }) {
  const [bookings, total] = await Promise.all([
    Booking.find({ status: { $nin: ["failed", "expired"] } })
      .populate("user", "name email")
      .populate("event", "name eventDate")
      .sort({ bookingDate: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Booking.countDocuments({ status: { $nin: ["failed", "expired"] } }),
  ]);
  return {
    bookings: bookings.map((booking) => ({
      id: booking._id.toString(),
      bookingReference: `EB-${booking._id.toString().slice(-8).toUpperCase()}`,
      userName: booking.user?.name || "Unknown customer",
      userEmail: booking.user?.email || null,
      eventName: booking.event?.name || "Unknown event",
      eventDate: booking.event?.eventDate || null,
      bookingDate: booking.bookingDate || booking.createdAt,
      tickets: booking.tickets,
      amount: booking.totalPrice,
      status: booking.status,
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
