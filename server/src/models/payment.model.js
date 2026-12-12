import mongoose from "mongoose";
import { isNonNegativeInteger } from "../utils/schema-validators.js";

const paymentSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
      maxlength: 128,
      sparse: true,
    },
    paymentMethod: {
      type: String,
      enum: ["RAZORPAY", "UPI", "DEBIT_CARD", "CREDIT_CARD", "NET_BANKING"],
      default: "RAZORPAY",
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: isNonNegativeInteger,
        message: "amount must be a non-negative integer amount in paise",
      },
    },
    status: {
      type: String,
      enum: [
        "PENDING",
        "AUTHORIZED",
        "SUCCESS",
        "FAILED",
        "EXPIRED",
        "REFUND_PENDING",
        "REFUNDED",
      ],
      default: "PENDING",
      index: true,
    },
    paymentReference: {
      type: String,
      trim: true,
      maxlength: 200,
    },
    failureReason: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ["razorpay"],
      default: "razorpay",
      index: true,
    },
    providerOrderId: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    providerPaymentId: {
      type: String,
      trim: true,
      sparse: true,
      index: true,
    },
    webhookEventIds: {
      type: [String],
      default: [],
    },
    reconciliationRequired: {
      type: Boolean,
      default: false,
      index: true,
    },
    refundId: {
      type: String,
      trim: true,
      sparse: true,
    },
    refundStatus: {
      type: String,
      enum: ["PENDING", "PROCESSED", "FAILED"],
    },
  },
  { timestamps: true }
);

paymentSchema.index({ user: 1, idempotencyKey: 1 }, {
  unique: true,
  sparse: true,
});

const Payment =
  mongoose.models.Payment || mongoose.model("Payment", paymentSchema);

export default Payment;
