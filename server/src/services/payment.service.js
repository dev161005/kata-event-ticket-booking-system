import crypto from "node:crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { env } from "../config/env.js";
import Booking from "../models/booking.model.js";
import Event from "../models/event.model.js";
import Payment from "../models/payment.model.js";
import {
  notifyBookingConfirmed,
  notifyPaymentFailure,
} from "./email-notification.service.js";
import {
  createTicketsForBooking,
  ensureTicketsForBooking,
} from "./ticket.service.js";
import { getUserTicketAllowance } from "./ticket-limit.service.js";

class PaymentPriceOverflowError extends Error {}
class PaymentMinimumAmountError extends Error {}
class RazorpayConfigurationError extends Error {}

function getRazorpayClient() {
  if (
    env.paymentProvider !== "razorpay" ||
    env.paymentMode !== "test" ||
    !env.razorpayKeyId ||
    !env.razorpayKeySecret ||
    !env.razorpayKeyId.startsWith("rzp_test_")
  ) {
    throw new RazorpayConfigurationError(
      "Razorpay test mode is not configured"
    );
  }
  return new Razorpay({
    key_id: env.razorpayKeyId,
    key_secret: env.razorpayKeySecret,
  });
}

async function restoreReservedSeats(pendingBooking, session) {
  const event = await Event.findById(pendingBooking.event).session(session);
  if (!event) return;
  await Event.findOneAndUpdate(
    {
      _id: pendingBooking.event,
      availableSeats: { $lte: event.totalSeats - pendingBooking.tickets },
    },
    { $inc: { availableSeats: pendingBooking.tickets } },
    { session }
  );
}

async function expirePendingPayment(paymentId) {
  const now = new Date();
  const payment = await Payment.findOne({
    _id: paymentId,
    status: { $in: ["PENDING", "AUTHORIZED"] },
  });
  if (!payment || payment.expiresAt > now) return payment;

  const session = await mongoose.startSession();
  let expired = null;
  try {
    await session.withTransaction(async () => {
      const pendingPayment = await Payment.findOne({
        _id: paymentId,
        status: { $in: ["PENDING", "AUTHORIZED"] },
      }).session(session);
      if (!pendingPayment) return;
      const pendingBooking = await Booking.findOne({
        _id: pendingPayment.booking,
        status: "pending",
      }).session(session);
      if (!pendingBooking) return;
      await restoreReservedSeats(pendingBooking, session);
      await Booking.findOneAndUpdate(
        { _id: pendingBooking._id, status: "pending" },
        { $set: { status: "expired" } },
        { session }
      );
      expired = await Payment.findOneAndUpdate(
        {
          _id: pendingPayment._id,
          status: { $in: ["PENDING", "AUTHORIZED"] },
        },
        {
          $set: {
            status: "EXPIRED",
            failureReason: "Reservation expired before payment completion",
          },
        },
        { returnDocument: "after", session }
      );
    });
  } finally {
    await session.endSession();
  }
  const expiredPayment = expired || await Payment.findById(paymentId);
  if (expiredPayment?.status === "EXPIRED") {
    await notifyPaymentFailure({
      bookingId: expiredPayment.booking,
      status: "EXPIRED",
      reason: "Reservation expired before payment completion",
    }).catch(() => {
      console.error("Expired-payment email notification failed");
    });
  }
  return expiredPayment;
}

async function populatePaymentResult(payment) {
  await payment.populate({
    path: "booking",
    populate: {
      path: "event",
      select: "name eventDate venue imageUrl imageAlt",
    },
  });
  return payment;
}

export async function createPaymentCheckout({
  eventId,
  tickets,
  userId,
  idempotencyKey,
}) {
  if (idempotencyKey) {
    const existing = await Payment.findOne({
      user: userId,
      idempotencyKey,
    }).populate({
      path: "booking",
      populate: {
        path: "event",
        select: "name eventDate venue imageUrl imageAlt",
      },
    });
    if (existing) return { existing: true, payment: existing };
  }

  let razorpay;
  try {
    razorpay = getRazorpayClient();
  } catch (error) {
    if (error instanceof RazorpayConfigurationError) {
      return { providerConfigError: true };
    }
    throw error;
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const now = new Date();
      const allowance = await getUserTicketAllowance({
        userId,
        eventId,
        now,
        session,
      });
      if (tickets > allowance.remaining) {
        result = { ticketLimitExceeded: true };
        return;
      }
      const event = await Event.findOneAndUpdate(
        {
          _id: eventId,
          isArchived: { $ne: true },
          eventDate: { $gt: now },
          availableSeats: { $gte: tickets },
        },
        { $inc: { availableSeats: -tickets } },
        { returnDocument: "after", session }
      );
      if (!event) return;

      const amount = event.price * tickets;
      if (!Number.isSafeInteger(amount)) {
        throw new PaymentPriceOverflowError();
      }
      if (amount < 100) throw new PaymentMinimumAmountError();

      const [booking] = await Booking.create(
        [{
          user: userId,
          event: event._id,
          tickets,
          totalPrice: amount,
          priceSnapshot: event.price,
          bookingDate: now,
          status: "pending",
        }],
        { session }
      );
      const [payment] = await Payment.create(
        [{
          booking: booking._id,
          user: userId,
          transactionId: `pending-${crypto.randomUUID()}`,
          idempotencyKey,
          paymentMethod: "RAZORPAY",
          amount,
          status: "PENDING",
          provider: "razorpay",
          expiresAt: new Date(now.getTime() + env.paymentReservationExpiryMs),
        }],
        { session }
      );
      result = { payment, booking, event };
    });
  } catch (error) {
    if (error instanceof PaymentPriceOverflowError) return { priceOverflow: true };
    if (error instanceof PaymentMinimumAmountError) return { minimumAmount: true };
    if (idempotencyKey && error?.code === 11000) {
      const existing = await Payment.findOne({
        user: userId,
        idempotencyKey,
      }).populate({
        path: "booking",
        populate: {
          path: "event",
          select: "name eventDate venue imageUrl imageAlt",
        },
      });
      if (existing) return { existing: true, payment: existing };
    }
    throw error;
  } finally {
    await session.endSession();
  }

  if (result?.ticketLimitExceeded) {
    return { ticketLimitExceeded: true };
  }
  if (!result) {
    const event = await Event.findById(eventId).select(
      "isArchived eventDate availableSeats"
    );
    if (!event) return { notFound: true };
    if (event.isArchived) return { archived: true };
    if (event.eventDate <= new Date()) return { started: true };
    if (event.availableSeats < tickets) return { insufficientSeats: true };
    return { conflict: true };
  }

  let order;
  try {
    order = await razorpay.orders.create({
      amount: result.payment.amount,
      currency: "INR",
      receipt: `eventbook_${result.booking._id}`,
      notes: {
        bookingId: result.booking._id.toString(),
        eventId: result.event._id.toString(),
        userId: userId.toString(),
      },
    });
  } catch {
    const sessionAfterOrderFailure = await mongoose.startSession();
    try {
      await sessionAfterOrderFailure.withTransaction(async () => {
        await restoreReservedSeats(result.booking, sessionAfterOrderFailure);
        await Booking.findOneAndUpdate(
          { _id: result.booking._id, status: "pending" },
          { $set: { status: "failed" } },
          { session: sessionAfterOrderFailure }
        );
        await Payment.findOneAndUpdate(
          { _id: result.payment._id, status: "PENDING" },
          {
            $set: {
              status: "FAILED",
              failureReason: "Razorpay order creation failed",
            },
          },
          { session: sessionAfterOrderFailure }
        );
      });
    } finally {
      await sessionAfterOrderFailure.endSession();
    }
    return { providerOrderError: true };
  }

  const updatedPayment = await Payment.findOneAndUpdate(
    { _id: result.payment._id, status: "PENDING" },
    {
      $set: {
        transactionId: order.id,
        providerOrderId: order.id,
        paymentReference: order.id,
      },
    },
    { returnDocument: "after" }
  );
  if (!updatedPayment) return { conflict: true };

  return {
    payment: updatedPayment,
    booking: result.booking,
    event: result.event,
    razorpay: {
      keyId: env.razorpayKeyId,
      orderId: order.id,
      amount: order.amount,
      currency: order.currency || "INR",
    },
  };
}

function verifyRazorpaySignature({
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  const secret = env.razorpayKeySecret;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");
  const received = Buffer.from(razorpaySignature, "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return (
    received.length === expectedBuffer.length &&
    crypto.timingSafeEqual(received, expectedBuffer)
  );
}

async function initiateRefund(razorpay, payment) {
  if (payment.refundId) return payment;
  await Payment.findOneAndUpdate(
    { _id: payment._id },
    {
      $set: {
        status: "REFUND_PENDING",
        reconciliationRequired: true,
        refundStatus: "PENDING",
      },
    }
  );
  try {
    const refund = await razorpay.payments.refund(payment.providerPaymentId, {
      amount: payment.amount,
    });
    return Payment.findOneAndUpdate(
      { _id: payment._id },
      {
        $set: {
          refundId: refund.id,
          refundStatus: refund.status === "processed" ? "PROCESSED" : "PENDING",
          status: refund.status === "processed" ? "REFUNDED" : "REFUND_PENDING",
        },
      },
      { returnDocument: "after" }
    );
  } catch {
    return Payment.findOneAndUpdate(
      { _id: payment._id },
      {
        $set: {
          refundStatus: "FAILED",
          status: "REFUND_PENDING",
          reconciliationRequired: true,
        },
      },
      { returnDocument: "after" }
    );
  }
}

export async function verifyPayment({
  paymentId,
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  let payment = await Payment.findOne({ _id: paymentId, user: userId });
  if (!payment) return { notFound: true };
  if (payment.providerOrderId !== razorpayOrderId) {
    return { wrongOrder: true };
  }
  if (payment.status === "SUCCESS") {
    await ensureTicketsForBooking(payment.booking);
    await populatePaymentResult(payment);
    await notifyBookingConfirmed({
      bookingId: payment.booking,
      paymentId: payment.providerPaymentId,
    }).catch(() => {
      console.error("Booking-confirmation email notification failed");
    });
    return { idempotent: true, payment, booking: payment.booking };
  }
  if (
    !verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    })
  ) {
    return { invalidSignature: true };
  }

  let razorpay;
  try {
    razorpay = getRazorpayClient();
  } catch (error) {
    if (error instanceof RazorpayConfigurationError) return { providerConfigError: true };
    throw error;
  }

  let providerPayment;
  try {
    providerPayment = await razorpay.payments.fetch(razorpayPaymentId);
  } catch {
    return { providerVerificationError: true };
  }
  if (
    providerPayment.order_id &&
    providerPayment.order_id !== payment.providerOrderId
  ) {
    return { wrongOrder: true };
  }

  if (
    ["PENDING", "AUTHORIZED"].includes(payment.status) &&
    payment.expiresAt <= new Date()
  ) {
    payment = await expirePendingPayment(payment._id);
  }

  if (payment.expiresAt <= new Date() || payment.status === "EXPIRED") {
    if (providerPayment.status === "captured") {
      payment = await Payment.findOneAndUpdate(
        { _id: payment._id },
        { $set: { providerPaymentId: razorpayPaymentId } },
        { returnDocument: "after" }
      );
      payment = await initiateRefund(razorpay, payment);
    }
    await populatePaymentResult(payment);
    return { latePayment: true, payment, booking: payment.booking };
  }

  if (providerPayment.status === "captured") {
    const session = await mongoose.startSession();
    let result;
    try {
      await session.withTransaction(async () => {
        const pendingPayment = await Payment.findOne({
          _id: paymentId,
          user: userId,
          status: { $in: ["PENDING", "AUTHORIZED"] },
        }).session(session);
        if (!pendingPayment) return;
        const pendingBooking = await Booking.findOne({
          _id: pendingPayment.booking,
          user: userId,
          status: "pending",
        }).session(session);
        if (!pendingBooking) return;
        const confirmed = await Payment.findOneAndUpdate(
          { _id: paymentId, status: { $in: ["PENDING", "AUTHORIZED"] } },
          {
            $set: {
              status: "SUCCESS",
              providerPaymentId: razorpayPaymentId,
              paymentReference: razorpayPaymentId,
              failureReason: undefined,
              reconciliationRequired: false,
            },
          },
          { returnDocument: "after", session }
        );
        const confirmedBooking = await Booking.findOneAndUpdate(
          { _id: pendingBooking._id, status: "pending" },
          { $set: { status: "confirmed" } },
          { returnDocument: "after", session }
        );
        if (!confirmed || !confirmedBooking) {
          throw new Error("Unable to confirm the captured payment booking");
        }
        await createTicketsForBooking(confirmedBooking, session);
        result = { payment: confirmed, booking: confirmedBooking };
      });
    } finally {
      await session.endSession();
    }

    if (!result) {
      payment = await Payment.findOne({ _id: paymentId, user: userId });
      await populatePaymentResult(payment);
      return { idempotent: true, payment, booking: payment.booking };
    }
    await populatePaymentResult(result.payment);
    await result.booking.populate({
      path: "event",
      select: "name eventDate venue imageUrl imageAlt",
    });
    await notifyBookingConfirmed({
      bookingId: result.booking._id,
      paymentId: razorpayPaymentId,
    }).catch(() => {
      console.error("Booking-confirmation email notification failed");
    });
    return { idempotent: false, ...result };
  }

  if (providerPayment.status === "authorized") {
    payment = await Payment.findOneAndUpdate(
      { _id: paymentId, user: userId, status: "PENDING" },
      {
        $set: {
          status: "AUTHORIZED",
          providerPaymentId: razorpayPaymentId,
          paymentReference: razorpayPaymentId,
        },
      },
      { returnDocument: "after" }
    );
  } else if (providerPayment.status === "failed") {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const pendingPayment = await Payment.findOne({
          _id: paymentId,
          user: userId,
          status: { $in: ["PENDING", "AUTHORIZED"] },
        }).session(session);
        if (!pendingPayment) return;
        const pendingBooking = await Booking.findOne({
          _id: pendingPayment.booking,
          status: "pending",
        }).session(session);
        if (!pendingBooking) return;
        await restoreReservedSeats(pendingBooking, session);
        await Booking.findOneAndUpdate(
          { _id: pendingBooking._id, status: "pending" },
          { $set: { status: "failed" } },
          { session }
        );
        payment = await Payment.findOneAndUpdate(
          { _id: paymentId, status: { $in: ["PENDING", "AUTHORIZED"] } },
          {
            $set: {
              status: "FAILED",
              providerPaymentId: razorpayPaymentId,
              failureReason: "Razorpay payment failed",
            },
          },
          { returnDocument: "after", session }
        );
      });
    } finally {
      await session.endSession();
    }
    if (payment?.status === "FAILED") {
      await notifyPaymentFailure({
        bookingId: payment.booking,
        status: "FAILED",
        reason: "Razorpay payment failed",
      }).catch(() => {
        console.error("Failed-payment email notification failed");
      });
    }
  }

  await populatePaymentResult(payment);
  return { idempotent: false, payment, booking: payment.booking };
}

export async function verifyPaymentByOrder({
  userId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  idempotencyKey,
}) {
  const payment = await Payment.findOne({
    user: userId,
    providerOrderId: razorpayOrderId,
  });
  if (!payment) return { notFound: true };
  return verifyPayment({
    paymentId: payment._id,
    userId,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    idempotencyKey,
  });
}

export async function getUserPayment(paymentId, userId) {
  let payment = await Payment.findOne({ _id: paymentId, user: userId });
  if (!payment) return null;
  if (
    ["PENDING", "AUTHORIZED"].includes(payment.status) &&
    payment.expiresAt <= new Date()
  ) {
    await expirePendingPayment(paymentId);
    payment = await Payment.findOne({ _id: paymentId, user: userId });
  }
  return populatePaymentResult(payment);
}

export async function listUserPayments(userId, { skip, limit }) {
  const [payments, total] = await Promise.all([
    Payment.find({ user: userId })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate({
        path: "booking",
        populate: {
          path: "event",
          select: "name eventDate venue imageUrl imageAlt",
        },
      }),
    Payment.countDocuments({ user: userId }),
  ]);
  return { payments, total };
}

export async function expirePendingReservations() {
  const expired = await Payment.find({
    status: { $in: ["PENDING", "AUTHORIZED"] },
    expiresAt: { $lte: new Date() },
  }).select("_id");
  for (const payment of expired) {
    await expirePendingPayment(payment._id);
  }
  return expired.length;
}

export async function handleRazorpayWebhook({ rawBody, signature }) {
  if (!env.razorpayWebhookSecret) return { configurationError: true };
  const expected = crypto
    .createHmac("sha256", env.razorpayWebhookSecret)
    .update(rawBody)
    .digest("hex");
  const received = Buffer.from(signature || "", "utf8");
  const expectedBuffer = Buffer.from(expected, "utf8");
  if (
    received.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(received, expectedBuffer)
  ) {
    return { invalid: true };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return { invalidPayload: true };
  }
  const eventId = payload.event_id;
  const entity = payload.payload?.payment?.entity || payload.payload?.order?.entity;
  const orderId = entity?.order_id || payload.payload?.order?.entity?.id;
  const providerPaymentId = payload.payload?.payment?.entity?.id;
  if (!orderId && !providerPaymentId) return { ignored: true };

  const payment = await Payment.findOne({
    $or: [
      ...(orderId ? [{ providerOrderId: orderId }] : []),
      ...(providerPaymentId ? [{ providerPaymentId }] : []),
    ],
  });
  if (!payment) return { ignored: true };
  if (orderId && payment.providerOrderId && orderId !== payment.providerOrderId) {
    return { ignored: true };
  }
  if (
    providerPaymentId &&
    payment.providerPaymentId &&
    providerPaymentId !== payment.providerPaymentId
  ) {
    return { ignored: true };
  }

  if (eventId && payment.webhookEventIds?.includes(eventId)) {
    if (payment.status === "SUCCESS") {
      await ensureTicketsForBooking(payment.booking);
      await notifyBookingConfirmed({
        bookingId: payment.booking,
        paymentId: payment.providerPaymentId,
      }).catch(() => {
        console.error("Webhook booking-confirmation email notification failed");
      });
    }
    return { duplicate: true };
  }
  const eventName = payload.event;
  if (eventName === "payment.captured" || eventName === "order.paid") {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const current = await Payment.findById(payment._id).session(session);
        if (!current) return;
        if (current.status === "EXPIRED" || current.status === "REFUND_PENDING" || current.status === "REFUNDED") {
          await Payment.findOneAndUpdate(
            { _id: current._id },
            {
              $set: {
                reconciliationRequired: true,
                providerPaymentId: providerPaymentId || current.providerPaymentId,
              },
            },
            { session }
          );
          return;
        }
        if (current.status === "SUCCESS") return;
        if (current.status === "FAILED") {
          await Payment.findOneAndUpdate(
            { _id: current._id },
            {
              $set: {
                reconciliationRequired: true,
                providerPaymentId: providerPaymentId || current.providerPaymentId,
              },
            },
            { session }
          );
          return;
        }
        const booking = await Booking.findOne({
          _id: current.booking,
          status: "pending",
        }).session(session);
        if (!booking) return;
        const confirmedBooking = await Booking.findOneAndUpdate(
          { _id: booking._id, status: "pending" },
          { $set: { status: "confirmed" } },
          { returnDocument: "after", session }
        );
        const confirmedPayment = await Payment.findOneAndUpdate(
          { _id: current._id, status: { $in: ["PENDING", "AUTHORIZED"] } },
          {
            $set: {
              status: "SUCCESS",
              providerPaymentId: providerPaymentId || current.providerPaymentId,
              paymentReference: providerPaymentId || current.providerPaymentId,
            },
          },
          { session }
        );
        if (!confirmedBooking || !confirmedPayment) {
          throw new Error("Unable to confirm the captured webhook payment");
        }
        await createTicketsForBooking(confirmedBooking, session);
      });
    } finally {
      await session.endSession();
    }
  } else if (eventName === "payment.failed") {
    if (payment.status === "SUCCESS") return { duplicate: true };
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const current = await Payment.findById(payment._id).session(session);
        if (!current || ["SUCCESS", "FAILED", "EXPIRED"].includes(current.status)) return;
        const booking = await Booking.findOne({
          _id: current.booking,
          status: "pending",
        }).session(session);
        if (!booking) return;
        await restoreReservedSeats(booking, session);
        await Booking.findOneAndUpdate(
          { _id: booking._id, status: "pending" },
          { $set: { status: "failed" } },
          { session }
        );
        await Payment.findOneAndUpdate(
          { _id: current._id },
          {
            $set: {
              status: "FAILED",
              providerPaymentId: providerPaymentId || current.providerPaymentId,
              failureReason: "Razorpay payment failed",
            },
          },
          { session }
        );
      });
    } finally {
      await session.endSession();
    }
  }
  if (eventId) {
    await Payment.updateOne(
      { _id: payment._id },
      { $addToSet: { webhookEventIds: eventId } }
    );
  }
  const updatedPayment = await Payment.findById(payment._id);
  if (updatedPayment?.status === "SUCCESS") {
    await ensureTicketsForBooking(updatedPayment.booking);
    await notifyBookingConfirmed({
      bookingId: updatedPayment.booking,
      paymentId: updatedPayment.providerPaymentId,
    }).catch(() => {
      console.error("Webhook booking-confirmation email notification failed");
    });
  } else if (updatedPayment?.status === "FAILED") {
    await notifyPaymentFailure({
      bookingId: updatedPayment.booking,
      status: "FAILED",
      reason: "Razorpay payment failed",
    }).catch(() => {
      console.error("Webhook failed-payment email notification failed");
    });
  }
  return { processed: true };
}
