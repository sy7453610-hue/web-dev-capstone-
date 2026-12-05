// Purpose: Handle ticket booking and seat reservation requests.
// Purpose: Seat locking, booking confirmation, cancellation, attendees and organizer stats
const crypto = require("crypto");
const Booking = require("../models/Booking");
const Event = require("../models/Event");
const sendBookingEmail = require("../utils/sendEmail");
const bookingEvents = require("../utils/bookingEvents");
const writeAuditLog = require("../utils/writeAuditLog");

const LOCK_MINUTES = 5;

const httpError = (status, message) => {
  const e = new Error(message);
  e.statusCode = status;
  return e;
};

// Tell every client watching this event that seats changed (Socket.IO rooms come in Phase 4)
const emitSeats = (req, eventId, seats, status) => {
  const io = req.app.get("io");
  if (io) io.to(`event:${eventId}`).emit("seatsUpdated", { eventId, seats, status });
};

// Make sure the event exists and is open for booking
const getOpenEvent = async (eventId) => {
  const event = await Event.findById(eventId);
  if (!event) throw httpError(404, "Event not found.");
  if (event.status !== "upcoming" || event.date < new Date()) {
    throw httpError(400, "Booking is closed for this event.");
  }
  return event;
};

const canManage = (event, user) =>
  user.role === "admin" || event.organizer.equals(user._id);

// POST /api/bookings/lock   body: { eventId, seats: ["A1","A2"] }
exports.lockSeats = async (req, res) => {
  const { eventId, seats } = req.body;
  const uniq = [...new Set(seats)];
  await getOpenEvent(eventId);

  const now = new Date();
  const until = new Date(now.getTime() + LOCK_MINUTES * 60 * 1000);

  // ONE atomic update: it matches only if EVERY seat is free (or expired / already mine).
  // So two users can never lock the same seat.
  const filter = {
    _id: eventId,
    $and: uniq.map((seatNumber) => ({
      seats: {
        $elemMatch: {
          seatNumber,
          $or: [
            { status: "available" },
            { status: "locked", lockedUntil: { $lt: now } },
            { status: "locked", lockedBy: req.user._id },
          ],
        },
      },
    })),
  };

  const result = await Event.updateOne(
    filter,
    {
      $set: {
        "seats.$[s].status": "locked",
        "seats.$[s].lockedBy": req.user._id,
        "seats.$[s].lockedUntil": until,
      },
    },
    { arrayFilters: [{ "s.seatNumber": { $in: uniq } }] }
  );

  if (result.matchedCount === 0) {
    throw httpError(409, "One or more seats are already taken. Please pick other seats.");
  }

  emitSeats(req, eventId, uniq, "locked");
  res.json({ message: `Seats locked for ${LOCK_MINUTES} minutes ⏳`, seats: uniq, lockedUntil: until });
};

// POST /api/bookings/release   body: { eventId, seats }  (user changed their mind)
exports.releaseSeats = async (req, res) => {
  const { eventId, seats } = req.body;
  const uniq = [...new Set(seats)];

  await Event.updateOne(
    { _id: eventId },
    {
      $set: {
        "seats.$[s].status": "available",
        "seats.$[s].lockedBy": null,
        "seats.$[s].lockedUntil": null,
      },
    },
    // only the seats THIS user has locked get released
    { arrayFilters: [{ "s.seatNumber": { $in: uniq }, "s.status": "locked", "s.lockedBy": req.user._id }] }
  );

  emitSeats(req, eventId, uniq, "available");
  res.json({ message: "Seats released 🕊️" });
};

// POST /api/bookings   body: { eventId, seats }  (payment is simulated)
exports.createBooking = async (req, res) => {
  const { eventId, seats } = req.body;
  const uniq = [...new Set(seats)];
  const event = await getOpenEvent(eventId);

  const now = new Date();

  // Seats must be locked by THIS user and the lock must still be valid
  const filter = {
    _id: eventId,
    $and: uniq.map((seatNumber) => ({
      seats: {
        $elemMatch: {
          seatNumber,
          status: "locked",
          lockedBy: req.user._id,
          lockedUntil: { $gt: now },
        },
      },
    })),
  };

  const result = await Event.updateOne(
    filter,
    { $set: { "seats.$[s].status": "booked", "seats.$[s].lockedBy": null, "seats.$[s].lockedUntil": null } },
    { arrayFilters: [{ "s.seatNumber": { $in: uniq } }] }
  );

  if (result.matchedCount === 0) {
    throw httpError(409, "Seat lock expired or seats not locked by you. Please select seats again.");
  }

  const booking = await Booking.create({
    user: req.user._id,
    event: eventId,
    seats: uniq,
    totalAmount: event.price * uniq.length,
    status: "confirmed",
    bookingCode: `TP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
  });

  // The socket layer turns this domain event into a private user notification.
  bookingEvents.emit("bookingConfirmed", {
    userId: req.user._id.toString(),
    bookingCode: booking.bookingCode,
    eventTitle: event.title,
    seats: uniq,
  });

  // Email must never break the booking, so it has its own try/catch
  let emailSent = false;
  try {
    await sendBookingEmail({ to: req.user.email, name: req.user.name, event, booking });
    emailSent = true;
  } catch (err) {
    console.error("📧 Email failed:", err.message);
  }

  emitSeats(req, eventId, uniq, "booked");
  res.status(201).json({ message: "Booking confirmed 🎉", emailSent, booking });
};

// GET /api/bookings/my
exports.getMyBookings = async (req, res) => {
  const bookings = await Booking.find({ user: req.user._id })
    .populate("event", "title date venue city posterUrl")
    .sort({ createdAt: -1 });
  res.json({ count: bookings.length, bookings });
};

// PUT /api/bookings/:id/cancel
exports.cancelBooking = async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw httpError(404, "Booking not found.");

  const isOwner = booking.user.equals(req.user._id);
  if (!isOwner && req.user.role !== "admin") throw httpError(403, "Not your booking.");
  if (booking.status !== "confirmed") throw httpError(400, "Only confirmed bookings can be cancelled.");

  const event = await Event.findById(booking.event);
  if (event && event.date < new Date()) throw httpError(400, "Event already happened.");

  booking.status = "cancelled";
  await booking.save();

  // Give the seats back
  if (event) {
    await Event.updateOne(
      { _id: event._id },
      { $set: { "seats.$[s].status": "available", "seats.$[s].lockedBy": null, "seats.$[s].lockedUntil": null } },
      { arrayFilters: [{ "s.seatNumber": { $in: booking.seats } }] }
    );
    emitSeats(req, event._id, booking.seats, "available");
  }

  if (req.user.role === "admin") {
    await writeAuditLog({
      admin: req.user._id,
      action: "booking_cancelled",
      targetType: "booking",
      targetId: booking._id,
      details: { bookingCode: booking.bookingCode },
    });
  }
  res.json({ message: "Booking cancelled. Seats are free again 💔", booking });
};

// GET /api/bookings/event/:eventId  (organizer dashboard: attendee list)
exports.getEventAttendees = async (req, res) => {
  const event = await Event.findById(req.params.eventId).select("title organizer");
  if (!event) throw httpError(404, "Event not found.");
  if (!canManage(event, req.user)) throw httpError(403, "Not your event.");

  const bookings = await Booking.find({ event: event._id, status: "confirmed" })
    .populate("user", "name email")
    .sort({ createdAt: -1 });

  const ticketsSold = bookings.reduce((sum, b) => sum + b.seats.length, 0);
  res.json({ event: event.title, bookings: bookings.length, ticketsSold, attendees: bookings });
};

// GET /api/bookings/organizer/stats  (organizer dashboard: revenue analytics)
exports.getOrganizerStats = async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { organizer: req.user._id };
  const events = await Event.find(filter).select("title date price totalSeats").lean();
  const ids = events.map((e) => e._id);

  const grouped = await Booking.aggregate([
    { $match: { event: { $in: ids }, status: "confirmed" } },
    {
      $group: {
        _id: "$event",
        revenue: { $sum: "$totalAmount" },
        bookings: { $sum: 1 },
        ticketsSold: { $sum: { $size: "$seats" } },
      },
    },
  ]);

  const byEvent = events.map((e) => {
    const g = grouped.find((x) => x._id.equals(e._id));
    const ticketsSold = g ? g.ticketsSold : 0;
    return {
      eventId: e._id,
      title: e.title,
      date: e.date,
      totalSeats: e.totalSeats,
      ticketsSold,
      occupancy: Math.round((ticketsSold / e.totalSeats) * 100), // %
      bookings: g ? g.bookings : 0,
      revenue: g ? g.revenue : 0,
    };
  });

  res.json({
    totals: {
      events: events.length,
      bookings: byEvent.reduce((s, e) => s + e.bookings, 0),
      ticketsSold: byEvent.reduce((s, e) => s + e.ticketsSold, 0),
      revenue: byEvent.reduce((s, e) => s + e.revenue, 0),
    },
    byEvent,
  });
};