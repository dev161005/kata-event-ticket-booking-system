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
    timezone: {
      type: String,
      default: "UTC",
      trim: true,
      maxlength: 100,
    },
    endDate: {
      type: Date,
      validate: {
        validator(value) {
          return value === undefined || value === null || value > this.eventDate;
        },
        message: "endDate must be later than eventDate",
      },
      index: true,
    },
    imageUrl: {
      type: String,
      trim: true,
      validate: {
        validator(value) {
          if (!value) return true;
          if (value.startsWith("/images/")) return true;
          try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
          } catch {
            return false;
          }
        },
        message: "imageUrl must be a valid HTTP, HTTPS, or local /images URL",
      },
    },
    imagePublicId: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    imageAlt: {
      type: String,
      trim: true,
      maxlength: 300,
    },
    imageSource: {
      type: String,
      trim: true,
      maxlength: 1000,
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
    isDemo: {
      type: Boolean,
      default: false,
      index: true,
    },
    demoSeedKey: {
      type: String,
      trim: true,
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
