// Purpose: Define authentication and GitHub OAuth routes.
// Purpose: Auth routes (signup, login, me, GitHub OAuth)
const express = require("express");
const passport = require("passport");
const { body } = require("express-validator");
const validate = require("../middleware/validate");
const { protect } = require("../middleware/authMiddleware");
const passportConfig = require("../config/passport");
const {
  register, login, getMe, updateProfile, githubCallback,
} = require("../controllers/authController");

const router = express.Router();

const requireGithubOAuth = (req, res, next) => {
  if (!passportConfig.isGithubConfigured()) {
    return res.status(503).json({ message: "GitHub sign-in is not configured on the server." });
  }
  next();
};

router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").isEmail().withMessage("Enter a valid email"),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
    body("role").optional().isIn(["user", "organizer"]).withMessage("Choose a valid account type"),
  ],
  validate,
  register
);

router.post(
  "/login",
  [
    body("email").isEmail().withMessage("Enter a valid email"),
    body("password").notEmpty().withMessage("Password is required"),
  ],
  validate,
  login
);

router.get("/me", protect, getMe);
router.put(
  "/profile",
  protect,
  [
    body("name").optional().trim().notEmpty().withMessage("Name cannot be empty"),
    body("avatar").optional({ checkFalsy: true }).isURL().withMessage("Avatar must be a valid URL"),
  ],
  validate,
  updateProfile
);

// GitHub OAuth
router.get("/github/status", (req, res) => {
  res.json({ configured: passportConfig.isGithubConfigured() });
});
router.get(
  "/github",
  requireGithubOAuth,
  passport.authenticate("github", { scope: ["user:email"], session: false })
);
router.get(
  "/github/callback",
  requireGithubOAuth,
  passport.authenticate("github", {
    session: false,
    failureRedirect: `${process.env.CLIENT_URL}/login?error=github`,
  }),
  githubCallback
);

module.exports = router;