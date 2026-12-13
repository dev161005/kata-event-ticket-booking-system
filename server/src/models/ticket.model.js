import mongoose from "mongoose";
import { isPositiveInteger } from "../utils/schema-validators.js";

const ticketSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Booking",
      required: true,
      index: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    ticketId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      match: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    },
    ticketNumber: {
      type: Number,
      required: true,
      validate: {
        validator: isPositiveInteger,
        message: "ticketNumber must be a positive integer",
      },
    },
    ticketCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: ["VALID", "CHECKED_IN", "CANCELLED"],
      default: "VALID",
      index: true,
    },
    qrTokenHashes: {
      type: [String],
      default: [],
      select: false,
    },
    checkedInAt: {
      type: Date,
    },
    cancelledAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

ticketSchema.index({ booking: 1, ticketNumber: 1 }, { unique: true });
ticketSchema.index({ event: 1, status: 1, createdAt: -1 });

const Ticket = mongoose.models.Ticket || mongoose.model("Ticket", ticketSchema);

export default Ticket;
