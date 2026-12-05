// Purpose: Define ticket booking and booking status routes.
const express = require("express");
const { body, param } = require("express-validator");
const { protect, authorize } = require("../middleware/authMiddleware");
const validate = require("../middleware/validate");
const {
  lockSeats,
  releaseSeats,
  createBooking,
  getMyBookings,
  cancelBooking,
  getEventAttendees,
  getOrganizerStats,
} = require("../controllers/bookingController");

const router = express.Router();
const seatRules = [
  body("eventId").isMongoId().withMessage("A valid eventId is required"),
  body("seats").isArray({ min: 1 }).withMessage("Select at least one seat"),
  body("seats.*").isString().trim().notEmpty().withMessage("Seat numbers must be valid"),
];

router.post("/lock", protect, seatRules, validate, lockSeats);
router.post("/release", protect, seatRules, validate, releaseSeats);
router.post("/", protect, seatRules, validate, createBooking);
router.get("/my", protect, getMyBookings);
router.get("/organizer/stats", protect, authorize("organizer", "admin"), getOrganizerStats);
router.get(
  "/event/:eventId",
  protect,
  authorize("organizer", "admin"),
  param("eventId").isMongoId().withMessage("A valid event ID is required"),
  validate,
  getEventAttendees
);
router.put(
  "/:id/cancel",
  protect,
  param("id").isMongoId().withMessage("A valid booking ID is required"),
  validate,
  cancelBooking
);

module.exports = router;
