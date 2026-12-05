// Purpose: Release expired seat locks and publish availability changes.
const Event = require("../models/Event");

const cleanExpiredLocks = async (io) => {
  const now = new Date();
  const events = await Event.find({
    seats: { $elemMatch: { status: "locked", lockedUntil: { $lte: now } } },
  }).select("_id seats.seatNumber seats.status seats.lockedUntil");

  for (const event of events) {
    const expiredSeats = event.seats
      .filter((seat) => seat.status === "locked" && seat.lockedUntil && seat.lockedUntil <= now)
      .map((seat) => seat.seatNumber);
    const releasedSeats = [];

    for (const seatNumber of expiredSeats) {
      const result = await Event.updateOne(
        {
          _id: event._id,
          seats: { $elemMatch: { seatNumber, status: "locked", lockedUntil: { $lte: now } } },
        },
        {
          $set: {
            "seats.$[seat].status": "available",
            "seats.$[seat].lockedBy": null,
            "seats.$[seat].lockedUntil": null,
          },
        },
        {
          arrayFilters: [
            { "seat.seatNumber": seatNumber, "seat.status": "locked", "seat.lockedUntil": { $lte: now } },
          ],
        }
      );
      if (result.modifiedCount > 0) releasedSeats.push(seatNumber);
    }

    if (releasedSeats.length) {
      io.to(`event:${event._id}`).emit("seatsUpdated", {
        eventId: event._id.toString(),
        seats: releasedSeats,
        status: "available",
      });
    }
  }
};

const startExpiredSeatCleanup = (io) => {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      await cleanExpiredLocks(io);
    } catch (error) {
      console.error("Expired seat-lock cleanup failed:", error.message);
    } finally {
      running = false;
    }
  }, 60 * 1000);
  timer.unref();
  return timer;
};

module.exports = startExpiredSeatCleanup;
module.exports.cleanExpiredLocks = cleanExpiredLocks;
