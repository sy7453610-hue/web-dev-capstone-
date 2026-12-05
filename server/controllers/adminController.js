// Purpose: Provide the protected reporting and management tools for admins.
const User = require("../models/User");
const Event = require("../models/Event");
const Booking = require("../models/Booking");
const AuditLog = require("../models/AuditLog");
const { BRAND_NAME } = require("../../client/src/config/brand.json");
const writeAuditLog = require("../utils/writeAuditLog");
const { cancelUserBookings } = require("../utils/adminSeatActions");

const httpError = (status, message) => Object.assign(new Error(message), { statusCode: status });
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const getPage = (query) => Math.max(Number.parseInt(query.page, 10) || 1, 1);
const getLimit = (query) => Math.min(Math.max(Number.parseInt(query.limit, 10) || 20, 1), 100);
const startOfUtcDay = (date) => {
  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);
  return start;
};

// Keep page and page-count metadata consistent across all admin tables.
const pagination = (total, page, limit) => ({
  total,
  page,
  limit,
  pages: Math.ceil(total / limit),
});

exports.getStats = async (req, res) => {
  const now = new Date();
  const todayStart = startOfUtcDay(now);
  const tomorrow = new Date(todayStart);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  const [
    users,
    organizers,
    events,
    upcomingEvents,
    bookingTotals,
    todayTotals,
    latestBookings,
    blockedUsers,
    cancelledEvents,
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: "organizer" }),
    Event.countDocuments(),
    Event.countDocuments({ status: "upcoming", date: { $gte: now } }),
    Booking.aggregate([
      { $match: { status: "confirmed" } },
      {
        $group: {
          _id: null,
          bookings: { $sum: 1 },
          ticketsSold: { $sum: { $size: "$seats" } },
          revenue: { $sum: "$totalAmount" },
        },
      },
    ]),
    Booking.aggregate([
      { $match: { createdAt: { $gte: todayStart, $lt: tomorrow } } },
      {
        $group: {
          _id: null,
          bookings: { $sum: 1 },
          revenue: {
            $sum: {
              $cond: [{ $eq: ["$status", "confirmed"] }, "$totalAmount", 0],
            },
          },
        },
      },
    ]),
    Booking.find()
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("user", "name email")
      .populate("event", "title date city"),
    User.countDocuments({ isActive: false }),
    Event.countDocuments({ status: "cancelled" }),
  ]);

  const totals = bookingTotals[0] || { bookings: 0, ticketsSold: 0, revenue: 0 };
  const today = todayTotals[0] || { bookings: 0, revenue: 0 };
  res.json({
    totals: {
      users,
      organizers,
      events,
      upcomingEvents,
      confirmedBookings: totals.bookings,
      ticketsSold: totals.ticketsSold,
      revenue: totals.revenue,
    },
    today,
    latestBookings,
    needsAttention: { blockedUsers, cancelledEvents },
  });
};

exports.getAnalytics = async (req, res) => {
  const now = new Date();
  const today = startOfUtcDay(now);
  const firstDay = new Date(today);
  firstDay.setUTCDate(firstDay.getUTCDate() - 29);

  const currentWeek = new Date(today);
  currentWeek.setUTCDate(currentWeek.getUTCDate() - ((currentWeek.getUTCDay() + 6) % 7));
  const firstWeek = new Date(currentWeek);
  firstWeek.setUTCDate(firstWeek.getUTCDate() - 49);
  const nextWeek = new Date(currentWeek);
  nextWeek.setUTCDate(nextWeek.getUTCDate() + 7);

  const [dailyRows, categoryRows, topEvents, weeklyRows] = await Promise.all([
    Booking.aggregate([
      { $match: { status: "confirmed", createdAt: { $gte: firstDay, $lt: new Date(today.getTime() + 86400000) } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "UTC" } },
          bookings: { $sum: 1 },
          revenue: { $sum: "$totalAmount" },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate([
      { $match: { status: "confirmed" } },
      { $lookup: { from: Event.collection.name, localField: "event", foreignField: "_id", as: "eventInfo" } },
      { $unwind: "$eventInfo" },
      {
        $group: {
          _id: "$eventInfo.category",
          bookings: { $sum: 1 },
          ticketsSold: { $sum: { $size: "$seats" } },
          revenue: { $sum: "$totalAmount" },
        },
      },
      { $sort: { revenue: -1 } },
    ]),
    Booking.aggregate([
      { $match: { status: "confirmed" } },
      {
        $group: {
          _id: "$event",
          bookings: { $sum: 1 },
          ticketsSold: { $sum: { $size: "$seats" } },
          revenue: { $sum: "$totalAmount" },
        },
      },
      { $lookup: { from: Event.collection.name, localField: "_id", foreignField: "_id", as: "eventInfo" } },
      { $unwind: "$eventInfo" },
      { $sort: { ticketsSold: -1, revenue: -1, "eventInfo.date": 1 } },
      { $limit: 5 },
      {
        $project: {
          _id: 0,
          eventId: "$_id",
          title: "$eventInfo.title",
          category: "$eventInfo.category",
          ticketsSold: 1,
          bookings: 1,
          revenue: 1,
        },
      },
    ]),
    User.aggregate([
      { $match: { createdAt: { $gte: firstWeek, $lt: nextWeek } } },
      {
        $group: {
          _id: { $dateTrunc: { date: "$createdAt", unit: "week", startOfWeek: "monday", timezone: "UTC" } },
          users: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  // Fill empty dates and weeks so charts keep a steady timeline.
  const dailyByDate = new Map(dailyRows.map((row) => [row._id, row]));
  const daily = Array.from({ length: 30 }, (_, index) => {
    const date = new Date(firstDay);
    date.setUTCDate(date.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    const row = dailyByDate.get(key);
    return { date: key, bookings: row?.bookings || 0, revenue: row?.revenue || 0 };
  });

  const usersByWeek = new Map(weeklyRows.map((row) => [new Date(row._id).toISOString().slice(0, 10), row.users]));
  const newUsersPerWeek = Array.from({ length: 8 }, (_, index) => {
    const weekStart = new Date(firstWeek);
    weekStart.setUTCDate(weekStart.getUTCDate() + index * 7);
    const key = weekStart.toISOString().slice(0, 10);
    return { weekStart: key, users: usersByWeek.get(key) || 0 };
  });

  res.json({ daily, byCategory: categoryRows, topEvents, newUsersPerWeek });
};

exports.getUsers = async (req, res) => {
  const { search, role, status } = req.query;
  const page = getPage(req.query);
  const limit = getLimit(req.query);
  const filter = {};
  if (role) filter.role = role;
  if (status === "blocked") filter.isActive = false;
  if (status === "active") filter.$and = [{ $or: [{ isActive: true }, { isActive: { $exists: false } }] }];
  if (search) {
    const match = new RegExp(escapeRegex(search), "i");
    const searchFilter = { $or: [{ name: match }, { email: match }] };
    if (filter.$and) filter.$and.push(searchFilter);
    else filter.$or = searchFilter.$or;
  }

  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select("-password -githubId")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  res.json({ ...pagination(total, page, limit), users });
};

exports.getUser = async (req, res) => {
  const user = await User.findById(req.params.id).select("-password -githubId").lean();
  if (!user) throw httpError(404, "User not found.");

  const [bookings, summaryRows] = await Promise.all([
    Booking.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate("event", "title date venue city")
      .lean(),
    Booking.aggregate([
      { $match: { user: user._id } },
      {
        $group: {
          _id: "$status",
          bookings: { $sum: 1 },
          tickets: { $sum: { $size: "$seats" } },
          spent: { $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, "$totalAmount", 0] } },
        },
      },
    ]),
  ]);
  const bookingSummary = summaryRows.reduce((summary, row) => ({
    ...summary,
    total: summary.total + row.bookings,
    tickets: summary.tickets + row.tickets,
    spent: summary.spent + row.spent,
    [row._id]: row.bookings,
  }), { total: 0, tickets: 0, spent: 0, confirmed: 0, cancelled: 0, pending: 0 });

  res.json({ user, bookingSummary, bookings });
};

exports.updateUserRole = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, "User not found.");
  if (user._id.equals(req.user._id)) throw httpError(403, "You cannot change your own role.");
  if (user.role === "admin" && req.body.role !== "admin") {
    const admins = await User.countDocuments({ role: "admin" });
    if (admins <= 1) throw httpError(400, "The last administrator cannot be demoted.");
    if (user.isActive !== false && await User.countDocuments({ role: "admin", isActive: { $ne: false } }) <= 1) {
      throw httpError(400, "The last active administrator cannot be demoted.");
    }
  }
  if (user.role === req.body.role) {
    return res.json({ message: "Account role is unchanged.", user });
  }

  const previousRole = user.role;
  user.role = req.body.role;
  await user.save();
  await writeAuditLog({
    admin: req.user._id,
    action: "user_role_changed",
    targetType: "user",
    targetId: user._id,
    details: { from: previousRole, to: user.role },
  });

  const safeUser = await User.findById(user._id).select("-password -githubId");
  res.json({ message: "User role updated.", user: safeUser });
};

exports.updateUserStatus = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, "User not found.");
  if (user._id.equals(req.user._id) && req.body.isActive === false) {
    throw httpError(403, "You cannot block your own account.");
  }
  if (user.isActive === req.body.isActive) {
    return res.json({ message: "Account status is unchanged.", user });
  }
  if (user.role === "admin" && req.body.isActive === false) {
    const admins = await User.countDocuments({ role: "admin", isActive: { $ne: false } });
    if (admins <= 1) throw httpError(400, "The last active administrator cannot be blocked.");
  }

  user.isActive = req.body.isActive;
  await user.save();
  await writeAuditLog({
    admin: req.user._id,
    action: user.isActive ? "user_unblocked" : "user_blocked",
    targetType: "user",
    targetId: user._id,
    details: { email: user.email },
  });

  const safeUser = await User.findById(user._id).select("-password -githubId");
  res.json({ message: user.isActive ? "User unblocked." : "User blocked.", user: safeUser });
};

exports.deleteUser = async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, "User not found.");
  if (user._id.equals(req.user._id)) throw httpError(403, "You cannot delete your own account.");
  if (user.role === "admin" && (
    await User.countDocuments({ role: "admin" }) <= 1
    || (user.isActive !== false && await User.countDocuments({ role: "admin", isActive: true }) <= 1)
  )) {
    throw httpError(400, "The last administrator cannot be deleted.");
  }

  let transferredEvents = 0;
  if (user.role === "organizer") {
    const upcomingEvents = await Event.find({
      organizer: user._id,
      status: "upcoming",
      date: { $gte: new Date() },
    }).select("_id");
    const eventIds = upcomingEvents.map((event) => event._id);
    const hasConfirmedBookings = eventIds.length
      ? await Booking.exists({ event: { $in: eventIds }, status: "confirmed" })
      : false;
    if (hasConfirmedBookings) {
      throw httpError(409, "This organizer has upcoming events with confirmed bookings. Cancel or reassign those events before deleting the account.");
    }

    // Keep old event pages and booking history connected after removing an organizer.
    const transfer = await Event.updateMany({ organizer: user._id }, { organizer: req.user._id });
    transferredEvents = transfer.modifiedCount || 0;
  }

  const cancelledBookings = await cancelUserBookings(req, user._id);
  await user.deleteOne();
  await writeAuditLog({
    admin: req.user._id,
    action: "user_deleted",
    targetType: "user",
    targetId: user._id,
    details: { email: user.email, transferredEvents, cancelledBookings },
  });
  res.json({ message: "User deleted.", transferredEvents, cancelledBookings });
};

exports.getEvents = async (req, res) => {
  const { search, category, status } = req.query;
  const page = getPage(req.query);
  const limit = getLimit(req.query);
  const filter = {};
  if (category) filter.category = category;
  if (status) filter.status = status;
  if (search) {
    const match = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ title: match }, { city: match }, { venue: match }];
  }

  const [total, events] = await Promise.all([
    Event.countDocuments(filter),
    Event.find(filter)
      .select("-seats")
      .populate("organizer", "name")
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  const ids = events.map((event) => event._id);
  const sales = ids.length ? await Booking.aggregate([
    { $match: { event: { $in: ids }, status: "confirmed" } },
    {
      $group: {
        _id: "$event",
        ticketsSold: { $sum: { $size: "$seats" } },
        revenue: { $sum: "$totalAmount" },
      },
    },
  ]) : [];
  const salesByEvent = new Map(sales.map((row) => [String(row._id), row]));
  const result = events.map((event) => {
    const metrics = salesByEvent.get(String(event._id));
    return { ...event, ticketsSold: metrics?.ticketsSold || 0, revenue: metrics?.revenue || 0 };
  });
  res.json({ ...pagination(total, page, limit), events: result });
};

exports.updateEventFeatured = async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) throw httpError(404, "Event not found.");
  const previous = event.featured;
  event.featured = req.body.featured;
  await event.save();
  await writeAuditLog({
    admin: req.user._id,
    action: "event_featured_changed",
    targetType: "event",
    targetId: event._id,
    details: { from: previous, to: event.featured, title: event.title },
  });
  res.json({ message: event.featured ? "Event featured." : "Event unfeatured.", event });
};

exports.getBookings = async (req, res) => {
  const { status, event, user, from, to, search } = req.query;
  const page = getPage(req.query);
  const limit = getLimit(req.query);
  const filter = {};
  if (status) filter.status = status;
  if (event) filter.event = event;
  if (user) filter.user = user;
  if (search) filter.bookingCode = new RegExp(escapeRegex(search), "i");
  if (from || to) {
    filter.createdAt = {};
    if (from) filter.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(to)) end.setUTCHours(23, 59, 59, 999);
      filter.createdAt.$lte = end;
    }
  }

  const [total, bookings] = await Promise.all([
    Booking.countDocuments(filter),
    Booking.find(filter)
      .populate("user", "name email")
      .populate("event", "title category city date")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  res.json({ ...pagination(total, page, limit), bookings });
};

const csvCell = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
const sendCsv = (res, filename, headers, rows) => {
  const content = [headers, ...rows].map((row) => row.map(csvCell).join(",")).join("\r\n");
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.send(`\uFEFF${content}`);
};

exports.exportUsersCsv = async (req, res) => {
  const users = await User.find().select("-password -githubId").sort({ createdAt: -1 }).lean();
  const rows = users.map((user) => [
    user._id,
    user.name,
    user.email,
    user.role,
    user.isActive === false ? "blocked" : "active",
    user.createdAt?.toISOString(),
    user.lastLoginAt?.toISOString() || "",
  ]);
  sendCsv(res, `${BRAND_NAME.toLowerCase()}-users.csv`, ["ID", "Name", "Email", "Role", "Status", "Joined", "Last login"], rows);
};

exports.exportBookingsCsv = async (req, res) => {
  const bookings = await Booking.find()
    .populate("user", "name email")
    .populate("event", "title city")
    .sort({ createdAt: -1 })
    .lean();
  const rows = bookings.map((booking) => [
    booking.bookingCode,
    booking.user?.name,
    booking.user?.email,
    booking.event?.title,
    booking.event?.city,
    booking.seats.join(" "),
    booking.totalAmount,
    booking.status,
    booking.createdAt?.toISOString(),
  ]);
  sendCsv(res, `${BRAND_NAME.toLowerCase()}-bookings.csv`, ["Booking code", "User", "Email", "Event", "City", "Seats", "Amount", "Status", "Booked at"], rows);
};

exports.getAuditLogs = async (req, res) => {
  const page = getPage(req.query);
  const limit = getLimit(req.query);
  const [total, logs] = await Promise.all([
    AuditLog.countDocuments(),
    AuditLog.find()
      .populate("admin", "name email")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);
  res.json({ ...pagination(total, page, limit), logs });
};

