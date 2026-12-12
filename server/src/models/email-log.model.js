import mongoose from "mongoose";

const emailLogSchema = new mongoose.Schema(
  {
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 128,
    },
    recipient: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    text: {
      type: String,
      required: true,
    },
    html: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "SENT", "FAILED"],
      default: "PENDING",
      index: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastError: {
      type: String,
      trim: true,
      maxlength: 1000,
    },
    sentAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

emailLogSchema.index({ status: 1, updatedAt: 1 });

const EmailLog =
  mongoose.models.EmailLog || mongoose.model("EmailLog", emailLogSchema);

export default EmailLog;
