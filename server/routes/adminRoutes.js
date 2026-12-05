// Purpose: Validate and protect every administrator API endpoint.
const express = require("express");
const { body, param, query } = require("express-validator");
const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const admin = require("../controllers/adminController");
const { updateEvent, deleteEvent } = require("../controllers/eventController");
const { cancelBooking } = require("../controllers/bookingController");

const router = express.Router();
const idRule = (name = "id") => param(name).isMongoId().withMessage("A valid ID is required.");
const pageRules = [
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive number."),
  query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be between 1 and 100."),
];
const searchRule = query("search").optional().trim().isLength({ max: 100 }).withMessage("Search text is too long.");

router.use(protect, authorize("admin"));

router.get("/stats", admin.getStats);
router.get("/analytics", admin.getAnalytics);

router.get(
  "/users",
  [
    ...pageRules,
    searchRule,
    query("role").optional().isIn(["user", "organizer", "admin"]).withMessage("Invalid role filter."),
    query("status").optional().isIn(["active", "blocked"]).withMessage("Status must be active or blocked."),
  ],
  validate,
  admin.getUsers
);
router.get("/users/:id", idRule(), validate, admin.getUser);
router.put(
  "/users/:id/role",
  [idRule(), body("role").isIn(["user", "organizer", "admin"]).withMessage("Choose a valid role.")],
  validate,
  admin.updateUserRole
);
router.put(
  "/users/:id/status",
  [idRule(), body("isActive").isBoolean().withMessage("isActive must be true or false.").toBoolean()],
  validate,
  admin.updateUserStatus
);
router.delete("/users/:id", idRule(), validate, admin.deleteUser);

router.get(
  "/events",
  [
    ...pageRules,
    searchRule,
    query("category").optional().isIn(["Movie", "Concert", "Comedy", "Workshop", "Sports", "Other"])
      .withMessage("Invalid category filter."),
    query("status").optional().isIn(["upcoming", "cancelled", "completed"]).withMessage("Invalid event status filter."),
  ],
  validate,
  admin.getEvents
);
router.put(
  "/events/:id/featured",
  [idRule(), body("featured").isBoolean().withMessage("featured must be true or false.").toBoolean()],
  validate,
  admin.updateEventFeatured
);
router.put(
  "/events/:id/status",
  [idRule(), body("status").isIn(["upcoming", "cancelled", "completed"]).withMessage("Invalid event status.")],
  validate,
  updateEvent
);
router.delete("/events/:id", idRule(), validate, deleteEvent);

router.get(
  "/bookings",
  [
    ...pageRules,
    searchRule,
    query("status").optional().isIn(["pending", "confirmed", "cancelled"]).withMessage("Invalid booking status."),
    query("event").optional().isMongoId().withMessage("Event must be a valid ID."),
    query("user").optional().isMongoId().withMessage("User must be a valid ID."),
    query("from").optional().isISO8601().withMessage("Enter a valid start date."),
    query("to").optional().isISO8601().withMessage("Enter a valid end date."),
    query("to").custom((value, { req }) => (
      !value || !req.query.from || new Date(req.query.from) <= new Date(value)
    )).withMessage("The end date must be on or after the start date."),
  ],
  validate,
  admin.getBookings
);
router.put("/bookings/:id/cancel", idRule(), validate, cancelBooking);

router.get("/export/users.csv", admin.exportUsersCsv);
router.get("/export/bookings.csv", admin.exportBookingsCsv);
router.get("/audit-logs", [...pageRules], validate, admin.getAuditLogs);

module.exports = router;
