import mongoose from "mongoose";
import {
  isNonNegativeInteger,
  isPositiveInteger,
} from "../utils/schema-validators.js";

const eventSchema = new mongoose.Schema(
  {
    eventCode: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    eventDate: {
      type: Date,
      required: true,
      index: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
      index: true,
      validate: {
        validator: isNonNegativeInteger,
        message: "price must be a non-negative integer amount in paise",
      },
    },
    totalSeats: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: isPositiveInteger,
        message: "totalSeats must be a positive integer",
      },
    },
    availableSeats: {
      type: Number,
      required: true,
      min: 0,
      validate: [
        {
          validator: isNonNegativeInteger,
          message: "availableSeats must be a non-negative integer",
        },
        {
          validator(value) {
            return Number.isSafeInteger(this.totalSeats) && value <= this.totalSeats;
          },
          message: "availableSeats cannot exceed totalSeats",
        },
      ],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    archivedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

const Event = mongoose.models.Event || mongoose.model("Event", eventSchema);

export default Event;
