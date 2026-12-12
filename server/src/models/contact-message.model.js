import mongoose from "mongoose";

const contactMessageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      enum: [
        "General Inquiry",
        "Booking Issue",
        "Payment Issue",
        "Ticket / QR Code Issue",
        "Cancellation Request",
        "Event Information",
        "Other",
      ],
      index: true,
    },
    bookingReference: {
      type: String,
      trim: true,
      maxlength: 100,
      index: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    referenceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 40,
      index: true,
    },
    status: {
      type: String,
      enum: ["NEW", "IN_PROGRESS", "RESOLVED"],
      default: "NEW",
      index: true,
    },
  },
  { timestamps: true }
);

contactMessageSchema.index({ name: "text", email: "text", referenceNumber: "text" });
contactMessageSchema.index({ status: 1, subject: 1, createdAt: -1 });

const ContactMessage =
  mongoose.models.ContactMessage ||
  mongoose.model("ContactMessage", contactMessageSchema);

export default ContactMessage;
