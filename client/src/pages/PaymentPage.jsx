import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { getPayment } from "../services/paymentService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";

export default function PaymentPage() {
  const { paymentId } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    getPayment(paymentId, { signal: controller.signal })
      .then(setResult)
      .catch((requestError) => {
        if (
          requestError.name !== "CanceledError" &&
          requestError.name !== "AbortError"
        ) {
          setError(
            getApiErrorMessage(requestError, "Unable to load this payment.")
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [paymentId]);

  if (loading) {
    return (
      <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">
        Loading payment…
      </p>
    );
  }

  const payment = result?.payment;
  const booking = result?.booking;
  if (error && !payment) {
    return (
      <section className="page-container page-container--narrow py-12">
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">
          {error}
        </p>
      </section>
    );
  }

  const success = payment?.status === "SUCCESS";
  const authorized = payment?.status === "AUTHORIZED";
  const failed = ["FAILED", "EXPIRED"].includes(payment?.status);
  const refund = ["REFUND_PENDING", "REFUND_PENDING", "REFUNDED"].includes(
    payment?.status
  );

  return (
    <section className="page-container page-container--narrow py-8 sm:py-10">
      <div className="rounded-3xl border border-violet-100 bg-white p-6 text-center shadow-lg shadow-violet-950/5 sm:p-10">
        {success ? (
          <>
            <span className="mx-auto inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
              RAZORPAY TEST PAYMENT SUCCESS
            </span>
            <h1 className="mt-5 text-3xl font-bold text-slate-950">
              Booking confirmed
            </h1>
            <p className="mt-3 text-slate-600">
              {booking?.eventName || "Event"} · {booking?.tickets} tickets
            </p>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {formatPrice(payment.amount)}
            </p>
            {booking?.eventDate && (
              <p className="mt-2 text-sm text-slate-500">
                {formatDate(booking.eventDate)} · {booking.venue}
              </p>
            )}
            {payment.providerPaymentId && (
              <p className="mt-3 font-mono text-xs text-slate-500">
                Razorpay payment: {payment.providerPaymentId}
              </p>
            )}
            <Link
              className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-brand-700 px-5 font-bold text-white"
              to={`/bookings/${booking?.bookingId || booking?.id}`}
            >
              View confirmed booking
            </Link>
          </>
        ) : authorized ? (
          <>
            <span className="mx-auto inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
              RAZORPAY AUTHORIZED
            </span>
            <h1 className="mt-5 text-3xl font-bold text-slate-950">
              Payment awaiting capture
            </h1>
            <p className="mt-3 text-slate-600">
              This authorization is not confirmed until Razorpay reports a captured payment.
            </p>
          </>
        ) : failed ? (
          <>
            <span className="mx-auto inline-flex rounded-full bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-800">
              RAZORPAY PAYMENT {payment.status}
            </span>
            <h1 className="mt-5 text-3xl font-bold text-slate-950">
              {payment.status === "EXPIRED"
                ? "Reservation expired"
                : "Payment failed"}
            </h1>
            <p className="mt-3 text-slate-600">
              {payment.failureReason ||
                "The Razorpay test payment was not completed."}{" "}
              Reserved seats were released.
            </p>
            {booking?.eventId && (
              <Link
                className="mt-7 inline-flex min-h-12 items-center rounded-xl bg-brand-700 px-5 font-bold text-white"
                to={`/checkout/${booking.eventId}?tickets=${booking.tickets || 1}`}
              >
                Retry payment
              </Link>
            )}
            <Link
              className="mt-3 block text-sm font-semibold text-brand-700"
              to="/my-bookings"
            >
              Back to my bookings
            </Link>
          </>
        ) : refund ? (
          <>
            <span className="mx-auto inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
              RECONCILIATION REQUIRED
            </span>
            <h1 className="mt-5 text-3xl font-bold text-slate-950">
              Late payment not confirmed
            </h1>
            <p className="mt-3 text-slate-600">
              This payment was captured after reservation expiry. The booking remains
              unconfirmed and a server-side refund is being reconciled.
            </p>
            {payment.refundId && (
              <p className="mt-3 font-mono text-xs text-slate-500">
                Refund: {payment.refundId}
              </p>
            )}
          </>
        ) : (
          <>
            <span className="mx-auto inline-flex rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
              RAZORPAY TEST PAYMENT PENDING
            </span>
            <h1 className="mt-5 text-3xl font-bold text-slate-950">
              Payment pending
            </h1>
            <p className="mt-3 text-slate-600">
              Complete checkout in the Razorpay Test interface.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
