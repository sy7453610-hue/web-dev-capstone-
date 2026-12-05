// Purpose: Handle event discovery and organizer event management.
// Purpose: CRUD for events + search/filter (organizer & admin manage, everyone can view)
const Event = require("../models/Event");
const Booking = require("../models/Booking");
const { cancelEventBookings } = require("../utils/adminSeatActions");
const writeAuditLog = require("../utils/writeAuditLog");

const SEATS_PER_ROW = 10;

// 25 seats -> A1..A10, B1..B10, C1..C5
const generateSeats = (total) =>
  Array.from({ length: total }, (_, i) => ({
    seatNumber: `${String.fromCharCode(65 + Math.floor(i / SEATS_PER_ROW))}${(i % SEATS_PER_ROW) + 1}`,
  }));

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const httpError = (status, message) => {
  const e = new Error(message);
  e.statusCode = status;
  return e;
};

// Only the owner organizer or an admin can change an event
const canManage = (event, user) =>
  user.role === "admin" || event.organizer.equals(user._id);

// An expired lock counts as available
const isFree = (s, now) =>
  s.status === "available" || (s.status === "locked" && s.lockedUntil && s.lockedUntil < now);

// POST /api/events
exports.createEvent = async (req, res) => {
  const { title, description, category, venue, city, date, price, posterUrl, totalSeats } = req.body;

  const event = await Event.create({
    title, description, category, venue, city, date, price, posterUrl, totalSeats,
    seats: generateSeats(totalSeats),
    organizer: req.user._id,
  });

  res.status(201).json({ message: "Event created 🎪", event });
};

// GET /api/events?search=&category=&city=&dateStart=&dateEnd=&sort=&page=&limit=
exports.getEvents = async (req, res) => {
  const { search, category, city, dateStart, dateEnd, sort = "date", page = 1, limit = 12 } = req.query;

  const now = new Date();
  const filter = { status: "upcoming", date: { $gte: now } };
  if (dateStart || dateEnd) {
    const start = new Date(dateStart);
    const end = new Date(dateEnd);
    if (!dateStart || !dateEnd || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
      throw httpError(400, "A valid date range is required.");
    }
    filter.date = { $gte: new Date(Math.max(now.getTime(), start.getTime())), $lt: end };
  }
  if (category) filter.category = category;
  if (city) filter.city = new RegExp(`^${escapeRegex(city)}$`, "i");
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: rx }, { venue: rx }, { description: rx }];
  }

  const sortMap = {
    date: { date: 1 },
    featured: { featured: -1, date: 1 },
    price_low: { price: 1 },
    price_high: { price: -1 },
    newest: { createdAt: -1 },
  };
  const pageNum = Math.max(parseInt(page) || 1, 1);
  const limitNum = Math.min(parseInt(limit) || 12, 50);

  let total;
  let events;

  if (sort === "trending") {
    const matchingEvents = await Event.find(filter).select("_id date").sort({ date: 1 }).lean();
    total = matchingEvents.length;

    const ticketSales = matchingEvents.length
      ? await Booking.aggregate([
          { $match: { status: "confirmed", event: { $in: matchingEvents.map(({ _id }) => _id) } } },
          { $group: { _id: "$event", ticketsSold: { $sum: { $size: "$seats" } } } },
        ])
      : [];
    const ticketsSoldByEvent = new Map(ticketSales.map(({ _id, ticketsSold }) => [String(_id), ticketsSold]));
    const pageEventIds = matchingEvents
      .sort((left, right) => (
        (ticketsSoldByEvent.get(String(right._id)) || 0) - (ticketsSoldByEvent.get(String(left._id)) || 0)
        || new Date(left.date) - new Date(right.date)
        || String(left._id).localeCompare(String(right._id))
      ))
      .slice((pageNum - 1) * limitNum, pageNum * limitNum)
      .map(({ _id }) => _id);
    const pageEvents = pageEventIds.length
      ? await Event.find({ _id: { $in: pageEventIds } }).populate("organizer", "name").lean()
      : [];
    const eventsById = new Map(pageEvents.map((event) => [String(event._id), event]));
    events = pageEventIds.map((id) => eventsById.get(String(id))).filter(Boolean);
  } else {
    [total, events] = await Promise.all([
      Event.countDocuments(filter),
      Event.find(filter)
        .sort(sortMap[sort] || sortMap.date)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .populate("organizer", "name")
        .lean(),
    ]);
  }

  const result = events.map(({ seats, ...rest }) => ({
    ...rest,
    availableSeats: seats.filter((s) => isFree(s, now)).length,
  }));

  res.json({ total, page: pageNum, pages: Math.ceil(total / limitNum), count: result.length, events: result });
};

// GET /api/events/:id  (includes the seat map)
exports.getEvent = async (req, res) => {
  const event = await Event.findById(req.params.id).populate("organizer", "name").lean();
  if (!event) throw httpError(404, "Event not found.");

  const now = new Date();
  // Hide who locked the seat, send only seat number + status
  event.seats = event.seats.map((s) => ({
    seatNumber: s.seatNumber,
    status: isFree(s, now) ? "available" : s.status,
  }));
  event.availableSeats = event.seats.filter((s) => s.status === "available").length;

  res.json({ event });
};

// GET /api/events/my/list  (organizer's own events, admin sees all)
exports.getMyEvents = async (req, res) => {
  const filter = req.user.role === "admin" ? {} : { organizer: req.user._id };
  const events = await Event.find(filter).select("-seats").sort({ date: 1 });
  res.json({ count: events.length, events });
};

// PUT /api/events/:id
exports.updateEvent = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw httpError(404, "Event not found.");
  if (!canManage(event, req.user)) throw httpError(403, "You can only edit your own events.");
  const previousStatus = event.status;

  // Whitelist: seats / organizer / totalSeats can't be changed from here
  const allowed = ["title", "description", "category", "venue", "city", "date", "price", "posterUrl", "status"];
  allowed.forEach((field) => {
    if (req.body[field] !== undefined) event[field] = req.body[field];
  });
  await event.save();

  if (req.body.status === "cancelled" && previousStatus !== "cancelled") {
    await cancelEventBookings(req, event);
  }
  if (req.user.role === "admin" && req.body.status && req.body.status !== previousStatus) {
    await writeAuditLog({
      admin: req.user._id,
      action: req.body.status === "cancelled" ? "event_cancelled" : "event_status_changed",
      targetType: "event",
      targetId: event._id,
      details: { title: event.title, from: previousStatus, to: event.status },
    });
  }

  res.json({ message: "Event updated ✨", event });
};

// DELETE /api/events/:id
exports.deleteEvent = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw httpError(404, "Event not found.");
  if (!canManage(event, req.user)) throw httpError(403, "You can only delete your own events.");

  await cancelEventBookings(req, event);
  await Booking.updateMany({ event: event._id }, { status: "cancelled" });
  await event.deleteOne();

  if (req.user.role === "admin") {
    await writeAuditLog({
      admin: req.user._id,
      action: "event_deleted",
      targetType: "event",
      targetId: event._id,
      details: { title: event.title },
    });
  }
  res.json({ message: "Event deleted 🗑️ (its bookings were cancelled)" });
};