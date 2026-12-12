import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import EventImage from "../components/EventImage.jsx";
import { getEvent } from "../services/eventService.js";
import {
  createPaymentCheckout,
  verifyPayment,
} from "../services/paymentService.js";
import { getTicketAllowance } from "../services/bookingService.js";
import { getApiErrorMessage } from "../utils/apiError.js";
import { formatDate, formatPrice } from "../utils/format.js";

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const existing = document.querySelector(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true));
      existing.addEventListener("error", () => resolve(false));
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const { eventId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [tickets, setTickets] = useState(Number(searchParams.get("tickets") || 1));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [remainingTickets, setRemainingTickets] = useState(10);
  const [allowanceLoading, setAllowanceLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getEvent(eventId, { signal: controller.signal })
      .then(setEvent)
      .catch((requestError) => {
        if (
          requestError.name !== "CanceledError" &&
          requestError.name !== "AbortError"
        ) {
          setError(getApiErrorMessage(requestError, "Unable to load checkout."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [eventId]);

  useEffect(() => {
    if (!event?.id) return;
    setAllowanceLoading(true);
    getTicketAllowance(event.id)
      .then((allowance) => setRemainingTickets(allowance.remainingTickets))
      .catch(() => setRemainingTickets(10))
      .finally(() => setAllowanceLoading(false));
  }, [event?.id]);

  const submitCheckout = async () => {
    if (
      !Number.isSafeInteger(tickets) ||
      tickets < 1 ||
      tickets > 10 ||
      tickets > remainingTickets ||
      tickets > (event?.availableSeats || 0)
    ) {
      setError(
        remainingTickets < 10
          ? `You can book ${remainingTickets} remaining ticket${remainingTickets === 1 ? "" : "s"} for this event.`
          : "Choose a valid available ticket quantity."
      );
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error("Razorpay Checkout could not be loaded");
      }

      const result = await createPaymentCheckout(
        eventId,
        tickets,
        "RAZORPAY",
        `checkout-${eventId}-${tickets}-${Date.now()}`
      );
      if (!result.razorpay?.orderId) {
        throw new Error("Razorpay order details were not returned");
      }

      const paymentId = result.payment.id;
      const options = {
        key: result.razorpay.keyId,
        amount: result.razorpay.amount,
        currency: result.razorpay.currency,
        name: "EventBook",
        description: `${event.name} - ${tickets} ticket(s)`,
        order_id: result.razorpay.orderId,
        prefill: {},
        theme: {
          color: "#6d28d9",
        },
        handler: async (response) => {
          setSubmitting(true);
          try {
            await verifyPayment(paymentId, response);
            navigate(`/payment/success/${paymentId}`);
          } catch (requestError) {
            setError(
              getApiErrorMessage(
                requestError,
                "Razorpay payment verification failed."
              )
            );
            navigate(`/payment/failed/${paymentId}`);
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setError("Razorpay Checkout was dismissed. Your reservation remains pending until it expires.");
          },
        },
      };

      const checkout = new window.Razorpay(options);
      checkout.on("payment.failed", () => {
        setSubmitting(false);
        setError("The Razorpay payment failed. No booking was confirmed.");
        navigate(`/payment/failed/${paymentId}`);
      });
      checkout.open();
    } catch (requestError) {
      setError(
        getApiErrorMessage(requestError, "Unable to start Razorpay Checkout.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <p aria-live="polite" className="px-5 py-16 text-center text-slate-600">
        Loading checkout…
      </p>
    );
  }
  if (!event) {
    return (
      <section className="page-container page-container--narrow py-12">
        <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-800">
          {error || "Event not found."}
        </p>
      </section>
    );
  }

  const amount = event.price * tickets;

  return (
    <section className="page-container page-container--medium py-8 sm:py-10">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-brand-700">
            Secure checkout
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-950">
            Razorpay Test Checkout
          </h1>
        </div>
        <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">
          TEST MODE
        </span>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_21rem]">
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row">
            <EventImage
              aspectClassName="h-44 w-full shrink-0 sm:w-52"
              event={event}
              loading="eager"
            />
            <div>
              <h2 className="text-xl font-bold text-slate-950">{event.name}</h2>
              <p className="mt-2 text-sm text-slate-600">
                {formatDate(event.eventDate)} · {event.venue}
              </p>
              <label
                className="mt-5 block text-sm font-semibold text-slate-700"
                htmlFor="checkout-tickets"
              >
                Ticket quantity
              </label>
              <input
                className="form-control mt-1.5 max-w-32"
                id="checkout-tickets"
                max={Math.min(event.availableSeats, remainingTickets)}
                min="1"
                onChange={(input) => setTickets(Number(input.target.value))}
                type="number"
                value={tickets}
              />
              <p className="mt-2 text-sm text-slate-600">
                {allowanceLoading
                  ? "Checking your ticket allowance…"
                  : `${remainingTickets} ticket${remainingTickets === 1 ? "" : "s"} remaining for this event`}
              </p>
            </div>
          </div>
        </div>
        <aside className="h-fit rounded-2xl border border-violet-100 bg-violet-50/50 p-5">
          <h2 className="text-lg font-bold text-slate-950">Payment summary</h2>
          <dl className="mt-5 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Price per ticket</dt>
              <dd className="font-semibold">{formatPrice(event.price)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-slate-600">Tickets</dt>
              <dd className="font-semibold">{tickets}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-violet-200 pt-3">
              <dt className="font-bold text-slate-900">Final payable</dt>
              <dd className="text-lg font-bold text-brand-800">
                {formatPrice(amount)}
              </dd>
            </div>
          </dl>
          {error && (
            <p aria-live="polite" role="alert" className="mt-4 text-sm text-rose-700">
              {error}
            </p>
          )}
          <button
            className="mt-5 min-h-12 w-full rounded-xl bg-brand-700 px-4 font-bold text-white disabled:opacity-60"
            disabled={submitting || allowanceLoading || remainingTickets < 1}
            onClick={submitCheckout}
            type="button"
          >
            {submitting ? "Opening checkout…" : "Pay securely with Razorpay"}
          </button>
          <p className="mt-3 text-center text-xs text-slate-500">
            Razorpay Test Mode only. EventBook never receives card or UPI credentials.
          </p>
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <p className="font-bold">Razorpay test UPI IDs</p>
            <p className="mt-1">Successful payment: <span className="font-mono">success@razorpay</span></p>
            <p>Failed payment: <span className="font-mono">failure@razorpay</span></p>
            <p className="mt-1">Do not enter a real or random UPI ID.</p>
            <p className="mt-2 font-semibold">
              Test QR scanning: UPI apps on a real phone may reject Razorpay test QR codes.
              Use the test VPA or choose the card/netbanking test flow instead.
            </p>
          </div>
        </aside>
      </div>
    </section>
  );
}
