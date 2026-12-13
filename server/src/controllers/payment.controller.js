import {
  createPaymentCheckout,
  getUserPayment,
  handleRazorpayWebhook,
  listUserPayments,
  verifyPayment,
  verifyPaymentByOrder,
} from "../services/payment.service.js";
import { validatePaginationQuery } from "../validators/event.validator.js";
import {
  isValidPaymentId,
  validateCheckoutInput,
  validateVerifyInput,
} from "../validators/payment.validator.js";

function respondError(response, status, message) {
  return response.status(status).json({ success: false, message });
}

function toBookingResponse(booking) {
  if (!booking) return null;
  const event = booking.event && booking.event._id ? booking.event : null;
  return {
    bookingId: booking._id?.toString() || booking.bookingId,
    eventId: event?._id?.toString() || booking.event?.toString() || null,
    eventName: event?.name || null,
    eventDate: event?.eventDate || null,
    venue: event?.venue || null,
    tickets: booking.tickets,
    pricePerTicket: booking.priceSnapshot,
    totalPrice: booking.totalPrice,
    bookingDate: booking.bookingDate,
    status: booking.status,
  };
}

function toPaymentResponse(payment) {
  return {
    paymentId: payment._id.toString(),
    bookingId: payment.booking?._id?.toString() || payment.booking?.toString(),
    transactionId: payment.transactionId,
    paymentMethod: "RAZORPAY",
    amount: payment.amount,
    status: payment.status,
    paymentReference: payment.paymentReference || null,
    failureReason: payment.failureReason || null,
    expiresAt: payment.expiresAt,
    provider: "razorpay",
    providerOrderId: payment.providerOrderId || null,
    providerPaymentId: payment.providerPaymentId || null,
    reconciliationRequired: payment.reconciliationRequired || false,
    refundId: payment.refundId || null,
    refundStatus: payment.refundStatus || null,
  };
}

function validatePaymentId(req, res) {
  if (!isValidPaymentId(req.params.id)) {
    respondError(res, 400, "Invalid payment ID");
    return null;
  }
  return req.params.id;
}

export async function checkout(req, res) {
  const validation = validateCheckoutInput(req.body);
  if (validation.error) return respondError(res, 400, validation.error);

  try {
    const result = await createPaymentCheckout({
      ...validation.value,
      userId: req.user._id,
    });
    if (result.ticketLimitExceeded) {
      return respondError(res, 400, "You can book a maximum of 10 tickets per event.");
    }
    if (result.notFound) return respondError(res, 404, "Event not found");
    if (result.archived) return respondError(res, 409, "Archived events cannot be booked");
    if (result.started) return respondError(res, 409, "Events that have started cannot be booked");
    if (result.insufficientSeats) return respondError(res, 409, "Insufficient available seats");
    if (result.priceOverflow) return respondError(res, 409, "Payment total exceeds the safe integer range");
    if (result.minimumAmount) return respondError(res, 400, "Payment amount must be at least 100 paise");
    if (result.conflict) return respondError(res, 409, "Checkout conflict; please try again");
    if (result.providerConfigError) {
      return respondError(res, 503, "Razorpay test mode is not configured");
    }
    if (result.providerOrderError) {
      return respondError(res, 502, "Unable to create Razorpay order");
    }

    const payment = result.payment;
    const booking = result.booking;
    const event = result.event || booking?.event;
    const bookingData = booking?.toObject ? booking.toObject() : booking;
    return res.status(result.existing ? 200 : 201).json({
      success: true,
      provider: "razorpay",
      mode: "test",
      key_id: result.razorpay?.keyId || null,
      order_id: result.razorpay?.orderId || null,
      amount: result.razorpay?.amount || null,
      currency: result.razorpay?.currency || null,
      payment_id: result.payment?._id?.toString() || null,
      razorpay: result.razorpay || null,
      payment: toPaymentResponse(payment),
      booking: toBookingResponse(
        bookingData
          ? { ...bookingData, event }
          : payment.booking
      ),
    });
  } catch {
    console.error("Razorpay payment checkout failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function verify(req, res) {
  const id = validatePaymentId(req, res);
  if (!id) return;
  const validation = validateVerifyInput(req.body);
  if (validation.error) return respondError(res, 400, validation.error);

  try {
    const result = await verifyPayment({
      paymentId: id,
      userId: req.user._id,
      ...validation.value,
    });
    if (result.notFound) return respondError(res, 404, "Payment not found");
    if (result.wrongOrder) return respondError(res, 400, "Razorpay Order ID does not match");
    if (result.invalidSignature) return respondError(res, 400, "Invalid Razorpay signature");
    if (result.providerConfigError) return respondError(res, 503, "Razorpay test mode is not configured");
    if (result.providerVerificationError) return respondError(res, 502, "Unable to verify Razorpay payment");
    if (result.latePayment) {
      return res.status(409).json({
        success: false,
        message: "Reservation expired; payment requires reconciliation",
        payment: toPaymentResponse(result.payment),
        booking: toBookingResponse(result.booking),
      });
    }

    return res.status(200).json({
      success: true,
      provider: "razorpay",
      mode: "test",
      payment: toPaymentResponse(result.payment),
      booking: toBookingResponse(result.booking),
    });
  } catch (error) {
    console.error(`Razorpay payment verification failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Internal server error");
  }
}

export async function verifyByOrder(req, res) {
  const validation = validateVerifyInput(req.body);
  if (validation.error) return respondError(res, 400, validation.error);

  try {
    const result = await verifyPaymentByOrder({
      userId: req.user._id,
      ...validation.value,
    });
    if (result.notFound) return respondError(res, 404, "Payment not found");
    if (result.wrongOrder) return respondError(res, 400, "Razorpay Order ID does not match");
    if (result.invalidSignature) return respondError(res, 400, "Invalid Razorpay signature");
    if (result.providerConfigError) return respondError(res, 503, "Razorpay test mode is not configured");
    if (result.providerVerificationError) return respondError(res, 502, "Unable to verify Razorpay payment");
    if (result.latePayment) {
      return res.status(409).json({
        success: false,
        message: "Reservation expired; payment requires reconciliation",
        payment: toPaymentResponse(result.payment),
        booking: toBookingResponse(result.booking),
      });
    }
    return res.status(200).json({
      success: true,
      message: "Payment verified successfully",
      payment: toPaymentResponse(result.payment),
      booking: toBookingResponse(result.booking),
    });
  } catch {
    console.error("Razorpay payment verification failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function webhook(req, res) {
  const signature = req.get("x-razorpay-signature");
  try {
    const result = await handleRazorpayWebhook({
      rawBody: req.body,
      signature,
    });
    if (result.configurationError) {
      return respondError(res, 503, "Razorpay webhook verification is not configured");
    }
    if (result.invalid) return respondError(res, 400, "Invalid Razorpay webhook signature");
    if (result.invalidPayload) return respondError(res, 400, "Invalid webhook payload");
    return res.status(200).json({ success: true, received: true });
  } catch (error) {
    console.error(`Razorpay webhook processing failed: ${error?.message || "unknown error"}`);
    return respondError(res, 500, "Webhook processing failed");
  }
}

export async function getById(req, res) {
  const id = validatePaymentId(req, res);
  if (!id) return;

  try {
    const payment = await getUserPayment(id, req.user._id);
    if (!payment) return respondError(res, 404, "Payment not found");
    return res.status(200).json({
      success: true,
      provider: "razorpay",
      mode: "test",
      payment: toPaymentResponse(payment),
      booking: toBookingResponse(payment.booking),
    });
  } catch {
    console.error("Razorpay payment retrieval failed");
    return respondError(res, 500, "Internal server error");
  }
}

export async function listMy(req, res) {
  const validation = validatePaginationQuery(req.query);
  if (validation.error) return respondError(res, 400, validation.error);

  try {
    const { payments, total } = await listUserPayments(
      req.user._id,
      validation.value
    );
    return res.status(200).json({
      success: true,
      provider: "razorpay",
      mode: "test",
      payments: payments.map((payment) => ({
        ...toPaymentResponse(payment),
        booking: toBookingResponse(payment.booking),
      })),
      pagination: {
        page: validation.value.page,
        limit: validation.value.limit,
        total,
        totalPages: Math.ceil(total / validation.value.limit),
      },
    });
  } catch {
    console.error("Razorpay payment list retrieval failed");
    return respondError(res, 500, "Internal server error");
  }
}
