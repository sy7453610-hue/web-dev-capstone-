// Purpose: Define the Mongoose booking model and ticket details.
// Purpose: Define the Mongoose booking model (a user's ticket purchase)
const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: "Event", required: true },
    seats: { type: [String], required: true }, // ["A1", "A2"]
    totalAmount: { type: Number, required: true },
    status: {
      type: String,
      enum: ["pending", "confirmed", "cancelled"],
      default: "pending",
    },
    bookingCode: { type: String, unique: true }, // shown on the ticket / QR code
  },
  { timestamps: true }
);

module.exports = mongoose.model("Booking", bookingSchema);