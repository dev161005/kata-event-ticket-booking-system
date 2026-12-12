import { CONTACT_SUBJECTS } from "../services/contact.service.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateContactInput(body = {}) {
  const errors = {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const bookingReference =
    typeof body.bookingReference === "string" ? body.bookingReference.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (!name) errors.name = "Full name is required.";
  else if (name.length > 100) errors.name = "Full name must be 100 characters or fewer.";

  if (!email) errors.email = "Email address is required.";
  else if (!emailPattern.test(email) || email.length > 254) {
    errors.email = "Enter a valid email address.";
  }

  if (!CONTACT_SUBJECTS.includes(subject)) {
    errors.subject = "Select a valid subject.";
  }

  if (bookingReference.length > 100) {
    errors.bookingReference = "Booking reference must be 100 characters or fewer.";
  }

  if (!message) errors.message = "Message is required.";
  else if (message.length < 10) errors.message = "Message must be at least 10 characters.";
  else if (message.length > 2000) errors.message = "Message must be 2000 characters or fewer.";

  if (Object.keys(errors).length) return { error: "Please correct the highlighted fields.", errors };
  return {
    value: { name, email, subject, bookingReference, message },
  };
}
