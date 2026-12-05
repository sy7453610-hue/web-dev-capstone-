// Purpose: Cancel bookings and release their seats for administrator actions.
const Booking = require("../models/Booking");
const Event = require("../models/Event");

const emitSeatsUpdated = (req, eventId, seats) => {
  const io = req.app.get("io");
  if (io) io.to(`event:${eventId}`).emit("seatsUpdated", { eventId, seats, status: "available" });
};

const cancelEventBookings = async (req, event) => {
  const bookings = await Booking.find({ event: event._id, status: "confirmed" }).select("seats");
  if (bookings.length) {
    await Booking.updateMany({ event: event._id, status: "confirmed" }, { status: "cancelled" });
  }

  const seatNumbers = event.seats.map((seat) => seat.seatNumber);
  event.seats.forEach((seat) => {
    seat.status = "available";
    seat.lockedBy = null;
    seat.lockedUntil = null;
  });
  await event.save();
  emitSeatsUpdated(req, event._id, seatNumbers);

  return { bookingsCancelled: bookings.length, seatsReleased: seatNumbers.length };
};

const cancelUserBookings = async (req, userId) => {
  const bookings = await Booking.find({ user: userId, status: "confirmed" }).select("event seats");
  if (!bookings.length) return 0;

  await Booking.updateMany({ user: userId, status: "confirmed" }, { status: "cancelled" });
  const seatsByEvent = new Map();
  bookings.forEach((booking) => {
    const eventId = String(booking.event);
    seatsByEvent.set(eventId, [...(seatsByEvent.get(eventId) || []), ...booking.seats]);
  });

  for (const [eventId, seats] of seatsByEvent) {
    const uniqueSeats = [...new Set(seats)];
    await Event.updateOne(
      { _id: eventId },
      {
        $set: {
          "seats.$[seat].status": "available",
          "seats.$[seat].lockedBy": null,
          "seats.$[seat].lockedUntil": null,
        },
      },
      { arrayFilters: [{ "seat.seatNumber": { $in: uniqueSeats } }] }
    );
    emitSeatsUpdated(req, eventId, uniqueSeats);
  }

  return bookings.length;
};

module.exports = { cancelEventBookings, cancelUserBookings };
