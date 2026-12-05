// Purpose: Define the Mongoose event model and seat inventory.
// Purpose: Define the Mongoose event model and seat inventory
const mongoose = require("mongoose");

// Each seat is a small sub-document, which makes seat locking possible later
const seatSchema = new mongoose.Schema(
  {
    seatNumber: { type: String, required: true }, // e.g. "A1"
    status: {
      type: String,
      enum: ["available", "locked", "booked"],
      default: "available",
    },
    lockedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    lockedUntil: { type: Date, default: null }, // lock expires after a few minutes
  },
  { _id: false }
);

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, "Title is required"], trim: true },
    description: { type: String, required: true },
    category: {
      type: String,
      enum: ["Movie", "Concert", "Comedy", "Workshop", "Sports", "Other"],
      default: "Other",
    },
    venue: { type: String, required: true },
    city: { type: String, required: true },
    date: { type: Date, required: [true, "Event date is required"] },
    price: { type: Number, required: true, min: 0 },
    posterUrl: { type: String, default: "" },
    totalSeats: { type: Number, required: true, min: 1 },
    seats: [seatSchema],
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: ["upcoming", "cancelled", "completed"], default: "upcoming" },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Event", eventSchema);