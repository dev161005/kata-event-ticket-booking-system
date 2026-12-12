import mongoose from "mongoose";
import {
  isNonNegativeInteger,
  isPositiveInteger,
} from "../utils/schema-validators.js";

const bookingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    tickets: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: isPositiveInteger,
        message: "tickets must be a positive integer",
      },
    },
    totalPrice: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: isNonNegativeInteger,
        message: "totalPrice must be a non-negative integer amount in paise",
      },
    },
    priceSnapshot: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: isNonNegativeInteger,
        message: "priceSnapshot must be a non-negative integer amount in paise",
      },
    },
    bookingDate: {
      type: Date,
      default: Date.now,
      index: true,
    },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled", "failed", "expired"],
      default: "confirmed",
      index: true,
    },
    reminder24SentAt: {
      type: Date,
    },
    reminder2SentAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

const Booking =
  mongoose.models.Booking || mongoose.model("Booking", bookingSchema);

export default Booking;
