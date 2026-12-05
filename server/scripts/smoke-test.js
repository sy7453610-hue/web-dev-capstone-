// Purpose: Exercise the main HTTP booking flow against the running local API.
require("dotenv").config();
const mongoose = require("mongoose");
const { randomUUID } = require("crypto");
const Booking = require("../models/Booking");
const Event = require("../models/Event");
const User = require("../models/User");
const AuditLog = require("../models/AuditLog");

const apiBase = (process.env.SMOKE_API_URL || `http://localhost:${process.env.PORT || 5000}/api`).replace(/\/+$/, "");
const runId = randomUUID().replace(/-/g, "");
const smokeEmails = [
  `smoke-user-${runId}@vibeo.test`,
  `smoke-second-${runId}@vibeo.test`,
  `smoke-organizer-${runId}@vibeo.test`,
  `smoke-public-admin-${runId}@vibeo.test`,
];
let smokeEventId;
const smokeEventIds = [];
const smokeUserIds = [];
const smokeBookingIds = [];
let adminId;

const request = async (path, { method = "GET", token, body } = {}) => {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
};

const check = (label, condition, details = "") => {
  if (!condition) throw new Error(`${label} failed${details ? `: ${details}` : ""}`);
  console.log(`PASS ${label}`);
};

const register = async (email, role) => {
  const response = await request("/auth/register", {
    method: "POST",
    body: { name: `Smoke ${role}`, email, password: "SmokeTest123!", role },
  });
  check(`register ${role}`, response.status === 201, response.data.message);
  return response.data;
};

const run = async () => {
  const normalUser = await register(smokeEmails[0], "user");
  smokeUserIds.push(normalUser.user.id);
  const secondUser = await register(smokeEmails[1], "user");
  smokeUserIds.push(secondUser.user.id);
  const organizer = await register(smokeEmails[2], "organizer");
  smokeUserIds.push(organizer.user.id);
  const publicAdminSignup = await request("/auth/register", {
    method: "POST",
    body: { name: "Smoke Admin", email: smokeEmails[3], password: "SmokeTest123!", role: "admin" },
  });
  check("public signup cannot create an admin", publicAdminSignup.status === 400);

  const login = await request("/auth/login", {
    method: "POST",
    body: { email: smokeEmails[0], password: "SmokeTest123!" },
  });
  check("login", login.status === 200 && Boolean(login.data.token), login.data.message);
  const userToken = login.data.token;

  const me = await request("/auth/me", { token: userToken });
  check("GET /auth/me", me.status === 200 && me.data.user.email === smokeEmails[0]);

  const adminLogin = await request("/auth/login", {
    method: "POST",
    body: {
      email: process.env.SMOKE_ADMIN_EMAIL || process.env.ADMIN_EMAIL || "admin@ticketpop.com",
      password: process.env.SMOKE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || "Test@1234",
    },
  });
  check("admin login", adminLogin.status === 200 && adminLogin.data.user.role === "admin", adminLogin.data.message);
  const adminToken = adminLogin.data.token;
  adminId = adminLogin.data.user.id;

  const selfDemotion = await request(`/admin/users/${adminId}/role`, {
    method: "PUT",
    token: adminToken,
    body: { role: "user" },
  });
  check("admin cannot demote their own account", selfDemotion.status === 403);
  const selfBlock = await request(`/admin/users/${adminId}/status`, {
    method: "PUT",
    token: adminToken,
    body: { isActive: false },
  });
  check("admin cannot block their own account", selfBlock.status === 403);
  const selfDelete = await request(`/admin/users/${adminId}`, { method: "DELETE", token: adminToken });
  const adminStillActive = await request("/auth/me", { token: adminToken });
  check(
    "last admin cannot be removed",
    selfDelete.status === 403 && adminStillActive.status === 200 && adminStillActive.data.user.role === "admin"
  );

  const organizerLogin = await request("/auth/login", {
    method: "POST",
    body: { email: smokeEmails[2], password: "SmokeTest123!" },
  });
  check("organizer login", organizerLogin.status === 200 && organizerLogin.data.user.role === "organizer");
  const organizerToken = organizerLogin.data.token;

  const eventDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
  const createEvent = await request("/events", {
    method: "POST",
    token: organizerToken,
    body: {
      title: `Vibeo Smoke ${runId}`,
      description: "A temporary event used to verify the booking flow. It is removed when this smoke test finishes.",
      category: "Concert",
      venue: "Smoke Test Hall",
      city: "Delhi",
      date: eventDate,
      price: 350,
      totalSeats: 10,
      posterUrl: "/images/events/concert-1.jpg",
    },
  });
  check("organizer creates an event", createEvent.status === 201, createEvent.data.message);
  smokeEventId = createEvent.data.event?._id;
  if (smokeEventId) smokeEventIds.push(smokeEventId);
  check("event creation returns an ID", Boolean(smokeEventId));

  const secondLogin = await request("/auth/login", {
    method: "POST",
    body: { email: smokeEmails[1], password: "SmokeTest123!" },
  });
  check("second user login", secondLogin.status === 200);
  const secondUserId = secondUser.user.id;
  const deniedAdminRoutes = [
    ["GET /admin/stats", "/admin/stats"],
    ["GET /admin/analytics", "/admin/analytics"],
    ["GET /admin/users", "/admin/users"],
    ["GET /admin/users/:id", `/admin/users/${secondUserId}`],
    ["PUT /admin/users/:id/role", `/admin/users/${secondUserId}/role`, "PUT", { role: "organizer" }],
    ["PUT /admin/users/:id/status", `/admin/users/${secondUserId}/status`, "PUT", { isActive: false }],
    ["DELETE /admin/users/:id", `/admin/users/${secondUserId}`, "DELETE"],
    ["GET /admin/events", "/admin/events"],
    ["PUT /admin/events/:id/featured", `/admin/events/${smokeEventId}/featured`, "PUT", { featured: true }],
    ["PUT /admin/events/:id/status", `/admin/events/${smokeEventId}/status`, "PUT", { status: "cancelled" }],
    ["DELETE /admin/events/:id", `/admin/events/${smokeEventId}`, "DELETE"],
    ["GET /admin/bookings", "/admin/bookings"],
    ["GET /admin/export/users.csv", "/admin/export/users.csv"],
    ["GET /admin/export/bookings.csv", "/admin/export/bookings.csv"],
    ["GET /admin/audit-logs", "/admin/audit-logs"],
  ];
  for (const [label, path, method = "GET", body] of deniedAdminRoutes) {
    const userResponse = await request(path, { method, token: userToken, body });
    check(`normal user denied ${label}`, userResponse.status === 403);
    const organizerResponse = await request(path, { method, token: organizerToken, body });
    check(`organizer denied ${label}`, organizerResponse.status === 403);
  }

  for (const [label, path] of [
    ["stats", "/admin/stats"],
    ["users", "/admin/users"],
    ["events", "/admin/events"],
    ["bookings", "/admin/bookings"],
    ["analytics", "/admin/analytics"],
  ]) {
    const response = await request(path, { token: adminToken });
    check(`admin can access ${label}`, response.status === 200, response.data.message);
  }
  const userDetails = await request(`/admin/users/${secondUserId}`, { token: adminToken });
  check("admin can view a user's booking summary", userDetails.status === 200 && Boolean(userDetails.data.bookingSummary));
  for (const path of ["/admin/export/users.csv", "/admin/export/bookings.csv"]) {
    const response = await request(path, { token: adminToken });
    check(`admin can download ${path.split("/").pop()}`, response.status === 200);
  }
  const featureEvent = await request(`/admin/events/${smokeEventId}/featured`, {
    method: "PUT",
    token: adminToken,
    body: { featured: true },
  });
  check("admin can feature an event", featureEvent.status === 200 && featureEvent.data.event?.featured === true);

  const noSalesEvent = await request("/events", {
    method: "POST",
    token: organizerToken,
    body: {
      title: `Vibeo Smoke No Sales ${runId}`,
      description: "A temporary zero-sales event used to verify trending order.",
      category: "Concert",
      venue: "Smoke Test Hall",
      city: "Mumbai",
      date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      price: 350,
      totalSeats: 10,
      posterUrl: "/images/events/concert-1.jpg",
    },
  });
  check("organizer creates a zero-sales event", noSalesEvent.status === 201, noSalesEvent.data.message);
  if (noSalesEvent.data.event?._id) smokeEventIds.push(noSalesEvent.data.event._id);

  const pastDateUpdate = await request(`/events/${smokeEventId}`, {
    method: "PUT",
    token: organizerToken,
    body: { date: new Date(Date.now() - 60 * 1000).toISOString() },
  });
  check("event updates reject past dates", pastDateUpdate.status === 400);

  const publicEvent = await request(`/events/${smokeEventId}`);
  check(
    "public event details do not expose organizer email",
    publicEvent.status === 200 && !Object.prototype.hasOwnProperty.call(publicEvent.data.event.organizer, "email")
  );

  const invalidEventId = await request("/events/not-an-id", {
    method: "DELETE",
    token: organizerToken,
  });
  check("event deletion validates its ID", invalidEventId.status === 400);

  const invalidAttendeeEventId = await request("/bookings/event/not-an-id", {
    token: organizerToken,
  });
  check("attendee lookup validates its event ID", invalidAttendeeEventId.status === 400);

  const search = new URLSearchParams({
    search: runId,
    category: "Concert",
    city: "Delhi",
    limit: "50",
  });
  const listing = await request(`/events?${search}`);
  check("event search and filters", listing.status === 200 && listing.data.events.some((event) => event._id === smokeEventId));

  const lockBody = { eventId: smokeEventId, seats: ["A1"] };
  const firstLock = await request("/bookings/lock", { method: "POST", token: userToken, body: lockBody });
  check("first user locks a seat", firstLock.status === 200, firstLock.data.message);

  const competingLock = await request("/bookings/lock", {
    method: "POST",
    token: secondLogin.data.token,
    body: lockBody,
  });
  check("a competing seat lock gets HTTP 409", competingLock.status === 409, competingLock.data.message);

  const confirmation = await request("/bookings", { method: "POST", token: userToken, body: lockBody });
  check("locked seat booking is confirmed", confirmation.status === 201 && confirmation.data.booking?.status === "confirmed", confirmation.data.message);
  smokeBookingIds.push(confirmation.data.booking._id);
  const protectedOrganizerDelete = await request(`/admin/users/${organizer.user.id}`, {
    method: "DELETE",
    token: adminToken,
  });
  check(
    "organizer with upcoming confirmed bookings cannot be deleted",
    protectedOrganizerDelete.status === 409
      && protectedOrganizerDelete.data.message.includes("upcoming events with confirmed bookings")
  );
  for (const [label, token] of [["normal user", userToken], ["organizer", organizerToken]]) {
    const response = await request(`/admin/bookings/${confirmation.data.booking._id}/cancel`, {
      method: "PUT",
      token,
    });
    check(`${label} denied PUT /admin/bookings/:id/cancel`, response.status === 403);
  }

  const trending = await request("/events?sort=trending&limit=50");
  const soldEventIndex = trending.data.events?.findIndex((event) => event._id === smokeEventId) ?? -1;
  const noSalesEventIndex = trending.data.events?.findIndex((event) => event._id === noSalesEvent.data.event._id) ?? -1;
  check(
    "trending sort ranks confirmed ticket sales above zero-sales events",
    trending.status === 200 && soldEventIndex >= 0 && noSalesEventIndex >= 0 && soldEventIndex < noSalesEventIndex
  );
  const trendingTopTen = await request("/events?sort=trending&limit=10");
  check("trending sort respects the requested limit", trendingTopTen.status === 200 && trendingTopTen.data.events?.length <= 10);

  const myBookings = await request("/bookings/my", { token: userToken });
  check("confirmed booking appears in my bookings", myBookings.status === 200 && myBookings.data.bookings.some((booking) => booking._id === confirmation.data.booking._id));

  const stats = await request("/bookings/organizer/stats", { token: organizerToken });
  const eventStats = stats.data.byEvent?.find((event) => String(event.eventId) === String(smokeEventId));
  check("organizer revenue stats include the sale", stats.status === 200 && eventStats?.ticketsSold === 1);

  const attendees = await request(`/bookings/event/${smokeEventId}`, { token: organizerToken });
  check("organizer attendee list includes the booking", attendees.status === 200 && attendees.data.attendees?.length === 1);

  const cancellation = await request(`/bookings/${confirmation.data.booking._id}/cancel`, {
    method: "PUT",
    token: userToken,
  });
  check("booking cancellation succeeds", cancellation.status === 200 && cancellation.data.booking?.status === "cancelled", cancellation.data.message);

  const eventAfterCancel = await request(`/events/${smokeEventId}`);
  const releasedSeat = eventAfterCancel.data.event?.seats?.find((seat) => seat.seatNumber === "A1");
  check("cancelled booking releases its seat", eventAfterCancel.status === 200 && releasedSeat?.status === "available");

  const adminBlock = await request(`/admin/users/${secondUserId}/status`, {
    method: "PUT",
    token: adminToken,
    body: { isActive: false },
  });
  check("admin can block a user", adminBlock.status === 200, adminBlock.data.message);
  const blockedLogin = await request("/auth/login", {
    method: "POST",
    body: { email: smokeEmails[1], password: "SmokeTest123!" },
  });
  check(
    "blocked user cannot log in",
    blockedLogin.status === 403 && blockedLogin.data.message === "Your account has been blocked. Contact support."
  );
  const unblock = await request(`/admin/users/${secondUserId}/status`, {
    method: "PUT",
    token: adminToken,
    body: { isActive: true },
  });
  check("admin can unblock a user", unblock.status === 200, unblock.data.message);

  const userDeleteBookingLock = await request("/bookings/lock", {
    method: "POST",
    token: secondLogin.data.token,
    body: { eventId: smokeEventId, seats: ["A4"] },
  });
  check("user can lock a seat before account deletion", userDeleteBookingLock.status === 200);
  const userDeleteBooking = await request("/bookings", {
    method: "POST",
    token: secondLogin.data.token,
    body: { eventId: smokeEventId, seats: ["A4"] },
  });
  check("account deletion test booking is confirmed", userDeleteBooking.status === 201);
  smokeBookingIds.push(userDeleteBooking.data.booking._id);
  const deletedUser = await request(`/admin/users/${secondUserId}`, { method: "DELETE", token: adminToken });
  check("admin can delete a user with confirmed bookings", deletedUser.status === 200);
  const afterUserDelete = await request(`/events/${smokeEventId}`);
  check(
    "deleting a user cancels bookings and releases their seats",
    afterUserDelete.data.event?.seats?.find((seat) => seat.seatNumber === "A4")?.status === "available"
  );

  const adminBooking = await request("/bookings/lock", {
    method: "POST",
    token: userToken,
    body: { eventId: smokeEventId, seats: ["A2"] },
  });
  check("user can lock a second seat for admin cancellation test", adminBooking.status === 200);
  const bookingForAdminCancel = await request("/bookings", {
    method: "POST",
    token: userToken,
    body: { eventId: smokeEventId, seats: ["A2"] },
  });
  check("second seat booking is confirmed", bookingForAdminCancel.status === 201);
  smokeBookingIds.push(bookingForAdminCancel.data.booking._id);
  const adminBookingCancel = await request(`/admin/bookings/${bookingForAdminCancel.data.booking._id}/cancel`, {
    method: "PUT",
    token: adminToken,
  });
  check("admin can cancel a booking", adminBookingCancel.status === 200, adminBookingCancel.data.message);
  const afterAdminBookingCancel = await request(`/events/${smokeEventId}`);
  check(
    "admin booking cancellation releases its seat",
    afterAdminBookingCancel.data.event?.seats?.find((seat) => seat.seatNumber === "A2")?.status === "available"
  );

  const eventCancelBooking = await request("/bookings/lock", {
    method: "POST",
    token: userToken,
    body: { eventId: smokeEventId, seats: ["A3"] },
  });
  check("user can lock a seat for event cancellation test", eventCancelBooking.status === 200);
  const bookingForEventCancel = await request("/bookings", {
    method: "POST",
    token: userToken,
    body: { eventId: smokeEventId, seats: ["A3"] },
  });
  check("event cancellation test booking is confirmed", bookingForEventCancel.status === 201);
  smokeBookingIds.push(bookingForEventCancel.data.booking._id);
  const eventCancellation = await request(`/admin/events/${smokeEventId}/status`, {
    method: "PUT",
    token: adminToken,
    body: { status: "cancelled" },
  });
  check("admin can cancel an event", eventCancellation.status === 200, eventCancellation.data.message);
  const afterEventCancel = await request(`/events/${smokeEventId}`);
  check(
    "cancelling an event releases its confirmed booking seats",
    afterEventCancel.status === 200
      && afterEventCancel.data.event?.status === "cancelled"
      && afterEventCancel.data.event?.seats?.find((seat) => seat.seatNumber === "A3")?.status === "available"
  );
  const auditLogs = await request("/admin/audit-logs", { token: adminToken });
  check(
    "admin actions are written to the audit log",
    auditLogs.status === 200 && auditLogs.data.logs?.some((log) => log.action === "event_cancelled")
  );

  if (!normalUser.token) throw new Error("Registration response did not contain a token.");
  console.log("Smoke test completed.");
};

const cleanup = async () => {
  if (!process.env.MONGO_URI) throw new Error("MONGO_URI is required to clean up smoke-test data.");

  try {
    await mongoose.connect(process.env.MONGO_URI);
    if (smokeEventIds.length) {
      await Booking.deleteMany({ event: { $in: smokeEventIds } });
      await Event.deleteMany({ _id: { $in: smokeEventIds } });
    }
    if (smokeUserIds.length || smokeEventIds.length) {
      await AuditLog.deleteMany({
        targetId: { $in: [...smokeUserIds, ...smokeEventIds, ...smokeBookingIds] },
      });
    }
    await User.deleteMany({ email: { $in: smokeEmails } });
  } finally {
    await mongoose.disconnect();
  }
};

run()
  .catch((error) => {
    console.error("Smoke test failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } catch (error) {
      console.error("Smoke-test cleanup failed:", error.message);
      process.exitCode = 1;
    }
  });
