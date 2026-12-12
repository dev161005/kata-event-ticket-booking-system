import api from "./api.js";

function normalizePayment(payment) {
  if (!payment) return null;
  return { ...payment, id: String(payment.paymentId || payment.id) };
}

function normalizeCheckout(data) {
  return {
    razorpay: data.razorpay || null,
    payment: normalizePayment(data.payment),
    booking: data.booking
      ? { ...data.booking, id: String(data.booking.bookingId || data.booking.id) }
      : null,
  };
}

export async function createPaymentCheckout(eventId, tickets, paymentMethod, idempotencyKey) {
  const { data } = await api.post("/payments/checkout", {
    eventId,
    tickets,
    paymentMethod,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });
  return normalizeCheckout(data);
}

export async function verifyPayment(paymentId, verification, idempotencyKey) {
  const { data } = await api.post(`/payments/${paymentId}/verify`, {
    razorpay_order_id: verification.razorpay_order_id,
    razorpay_payment_id: verification.razorpay_payment_id,
    razorpay_signature: verification.razorpay_signature,
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });
  return normalizeCheckout(data);
}

export async function getPayment(paymentId, options = {}) {
  const config = options.signal ? { signal: options.signal } : undefined;
  const { data } = config
    ? await api.get(`/payments/${paymentId}`, config)
    : await api.get(`/payments/${paymentId}`);
  return normalizeCheckout(data);
}
