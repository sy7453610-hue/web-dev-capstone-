// Purpose: Define event discovery and organizer event routes.
// Purpose: Event routes (public browse, organizer/admin manage)
const express = require("express");
const { body, param } = require("express-validator");
const validate = require("../middleware/validate");
const { protect, authorize } = require("../middleware/authMiddleware");
const {
  createEvent, getEvents, getEvent, getMyEvents, updateEvent, deleteEvent,
} = require("../controllers/eventController");

const router = express.Router();
const manage = [protect, authorize("organizer", "admin")];

const categories = ["Movie", "Concert", "Comedy", "Workshop", "Sports", "Other"];

const createRules = [
  body("title").trim().notEmpty().withMessage("Title is required"),
  body("description").trim().notEmpty().withMessage("Description is required"),
  body("category").isIn(categories).withMessage("Invalid category"),
  body("venue").trim().notEmpty().withMessage("Venue is required"),
  body("city").trim().notEmpty().withMessage("City is required"),
  body("date")
    .isISO8601().withMessage("Enter a valid date")
    .custom((v) => new Date(v) > new Date()).withMessage("Event date must be in the future"),
  body("price").isFloat({ min: 0 }).withMessage("Price must be 0 or more"),
  body("totalSeats").isInt({ min: 1, max: 260 }).withMessage("Seats must be between 1 and 260"),
];

const updateRules = [
  param("id").isMongoId().withMessage("A valid event ID is required"),
  body("title").optional().trim().notEmpty().withMessage("Title cannot be empty"),
  body("description").optional().trim().notEmpty().withMessage("Description cannot be empty"),
  body("category").optional().isIn(categories).withMessage("Invalid category"),
  body("venue").optional().trim().notEmpty().withMessage("Venue cannot be empty"),
  body("city").optional().trim().notEmpty().withMessage("City cannot be empty"),
  body("date")
    .optional()
    .isISO8601().withMessage("Enter a valid date")
    .bail()
    .custom((value) => new Date(value) > new Date()).withMessage("Event date must be in the future"),
  body("price").optional().isFloat({ min: 0 }).withMessage("Price must be 0 or more"),
  body("posterUrl").optional().isString().withMessage("Poster URL must be text"),
  body("status").optional().isIn(["upcoming", "cancelled", "completed"]).withMessage("Invalid status"),
];

router.get("/", getEvents);
router.get("/my/list", ...manage, getMyEvents); // keep above "/:id"
router.get("/:id", getEvent);
router.post("/", ...manage, createRules, validate, createEvent);
router.put("/:id", ...manage, updateRules, validate, updateEvent);
router.delete(
  "/:id",
  ...manage,
  param("id").isMongoId().withMessage("A valid event ID is required"),
  validate,
  deleteEvent
);

module.exports = router;