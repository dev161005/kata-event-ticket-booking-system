import {
  ChevronDown,
  Clock3,
  Mail,
  MapPin,
  MessageSquareText,
  Send,
} from "lucide-react";
import { useEffect, useState } from "react";
import Button from "../components/Button.jsx";
import ToastNotification from "../components/ToastNotification.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getContactConfig, submitContactMessage } from "../services/contactService.js";
import { getApiErrorMessage } from "../utils/apiError.js";

const subjects = [
  "General Inquiry",
  "Booking Issue",
  "Payment Issue",
  "Ticket / QR Code Issue",
  "Cancellation Request",
  "Event Information",
  "Other",
];

const faqs = [
  ["How can I book an event?", "Open Events, choose an event, enter the ticket quantity, continue to checkout, and complete the supported Razorpay Test Mode payment."],
  ["How do I receive my digital ticket?", "After booking confirmation, open My Bookings or the booking details page to view the digital ticket link and booking reference."],
  ["What should I do if payment succeeds but booking is not confirmed?", "Wait briefly for the payment verification to refresh, then open My Bookings. If the status remains pending, submit a Payment Issue using the Razorpay booking reference."],
  ["How can I validate my ticket?", "QR ticket validation is not currently available in this application. Use the booking reference and booking details in My Bookings, and contact support if they do not match."],
  ["How can I contact support about a booking?", "Use this form and include the optional booking reference so the support team can locate your request."],
];

const initialForm = {
  name: "",
  email: "",
  subject: "",
  bookingReference: "",
  message: "",
};

export default function ContactPage() {
  const { user } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [config, setConfig] = useState({ supportEmail: "", supportHours: "", businessLocation: "" });
  const [submitting, setSubmitting] = useState(false);
  const [reference, setReference] = useState("");
  const [apiError, setApiError] = useState("");
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    getContactConfig()
      .then(setConfig)
      .catch(() => setConfig({ supportEmail: "", supportHours: "", businessLocation: "" }));
  }, []);

  useEffect(() => {
    if (user) {
      setForm((current) => ({
        ...current,
        name: current.name || user.name || "",
        email: current.email || user.email || "",
      }));
    }
  }, [user]);

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Full name is required.";
    if (!form.email.trim()) next.email = "Email address is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address.";
    if (!form.subject) next.subject = "Subject is required.";
    if (!form.message.trim()) next.message = "Message is required.";
    else if (form.message.trim().length < 10) next.message = "Message must be at least 10 characters.";
    else if (form.message.trim().length > 2000) next.message = "Message must be 2000 characters or fewer.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setApiError("");
    setReference("");
    try {
      const result = await submitContactMessage(form);
      setReference(result.referenceNumber);
      setForm(initialForm);
    } catch (requestError) {
      setApiError(
        getApiErrorMessage(requestError, "We could not submit your support request. Please try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <section className="bg-[#17142f] text-white">
        <div className="page-container py-14 sm:py-16">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-300">Customer Support</p>
          <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">We&apos;re Here to Help.</h1>
          <p className="mt-4 max-w-2xl leading-7 text-violet-100">
            Tell us about a booking, payment, cancellation, or event question. Our support request form keeps the details together for review.
          </p>
        </div>
      </section>

      <section className="page-container py-10 sm:py-14">
        <div className="grid gap-6 lg:grid-cols-[0.72fr_1.28fr]">
          <aside className="space-y-4">
            <article className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><Mail aria-hidden="true" size={18} /></span>
                <div><h2 className="font-bold text-slate-950">Support email</h2><p className="mt-1 break-all text-sm text-slate-600">{config.supportEmail || "Not configured"}</p></div>
              </div>
            </article>
            <article className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><Clock3 aria-hidden="true" size={18} /></span>
                <div><h2 className="font-bold text-slate-950">Support hours</h2><p className="mt-1 text-sm text-slate-600">{config.supportHours || "Not configured"}</p></div>
              </div>
            </article>
            {config.businessLocation && (
              <article className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700"><MapPin aria-hidden="true" size={18} /></span>
                  <div><h2 className="font-bold text-slate-950">Business location</h2><p className="mt-1 text-sm text-slate-600">{config.businessLocation}</p></div>
                </div>
              </article>
            )}
          </aside>

          <form className="rounded-3xl border border-violet-100 bg-white p-5 shadow-sm sm:p-7" noValidate onSubmit={submit}>
            <div className="flex items-center gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-violet-700 text-white"><MessageSquareText aria-hidden="true" size={20} /></span>
              <div><p className="text-sm font-bold uppercase tracking-wide text-violet-700">Send a request</p><h2 className="text-2xl font-bold text-slate-950">Contact Us</h2></div>
            </div>

            {reference && (
              <p aria-live="polite" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800" role="status">
                Request received. Your contact reference is <strong>{reference}</strong>.
              </p>
            )}
            {apiError && <p aria-live="polite" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700" role="alert">{apiError}</p>}

            <div className="mt-6 grid gap-5 sm:grid-cols-2">
              {[
                ["name", "Full Name", "text", "Your full name"],
                ["email", "Email Address", "email", "you@example.com"],
              ].map(([name, label, type, placeholder]) => (
                <label key={name}>
                  <span className="text-sm font-semibold text-slate-800">{label} <span aria-hidden="true">*</span></span>
                  <input aria-invalid={Boolean(errors[name])} className="form-control mt-2" name={name} onChange={updateField} placeholder={placeholder} type={type} value={form[name]} />
                  {errors[name] && <span className="mt-1 block text-sm text-rose-700">{errors[name]}</span>}
                </label>
              ))}
              <label>
                <span className="text-sm font-semibold text-slate-800">Subject <span aria-hidden="true">*</span></span>
                <select aria-invalid={Boolean(errors.subject)} className="form-control mt-2" name="subject" onChange={updateField} value={form.subject}>
                  <option value="">Select a subject</option>
                  {subjects.map((subject) => <option key={subject}>{subject}</option>)}
                </select>
                {errors.subject && <span className="mt-1 block text-sm text-rose-700">{errors.subject}</span>}
              </label>
              <label>
                <span className="text-sm font-semibold text-slate-800">Booking Reference <span className="font-normal text-slate-500">(optional)</span></span>
                <input className="form-control mt-2" name="bookingReference" onChange={updateField} placeholder="Booking or payment reference" value={form.bookingReference} />
              </label>
              <label className="sm:col-span-2">
                <span className="text-sm font-semibold text-slate-800">Message <span aria-hidden="true">*</span></span>
                <textarea aria-invalid={Boolean(errors.message)} className="form-control mt-2 min-h-36 resize-y" maxLength={2000} name="message" onChange={updateField} placeholder="Describe how we can help…" value={form.message} />
                <span className="mt-1 flex justify-between text-xs text-slate-500"><span>{errors.message || "Minimum 10 characters"}</span><span>{form.message.length}/2000</span></span>
              </label>
            </div>
            <Button className="mt-6 w-full sm:w-auto" disabled={submitting} type="submit">
              <Send aria-hidden="true" size={17} /> {submitting ? "Submitting…" : "Send request"}
            </Button>
          </form>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-14">
        <div className="page-container--narrow page-container">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-violet-700">Frequently Asked Questions</p>
          <h2 className="mt-3 text-3xl font-bold text-slate-950">Quick answers</h2>
          <div className="mt-6 space-y-3">
            {faqs.map(([question, answer], index) => {
              const open = openFaq === index;
              return (
                <article className="overflow-hidden rounded-2xl border border-slate-200" key={question}>
                  <button aria-expanded={open} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-bold text-slate-900" onClick={() => setOpenFaq(open ? -1 : index)} type="button">
                    {question}
                    <ChevronDown aria-hidden="true" className={`shrink-0 transition ${open ? "rotate-180" : ""}`} size={18} />
                  </button>
                  {open && <p className="border-t border-slate-100 px-5 py-4 text-sm leading-6 text-slate-600">{answer}</p>}
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
