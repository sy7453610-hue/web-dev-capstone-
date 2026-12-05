// Purpose: Handle registration, login, and OAuth authentication requests.
// Purpose: Handle signup, login, current user and GitHub OAuth callback
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");

// POST /api/auth/register
exports.register = async (req, res) => {
  const { name, email, password, role } = req.body;

  const exists = await User.findOne({ email });
  if (exists) return res.status(400).json({ message: "Email already registered." });

  // Security: nobody can sign up as admin. Only user / organizer.
  const safeRole = role === "organizer" ? "organizer" : "user";

  const hashedPassword = await bcrypt.hash(password, 10); // hashing = password scramble
  const user = await User.create({ name, email, password: hashedPassword, role: safeRole });

  res.status(201).json({
    message: "Signup successful 🎉",
    token: generateToken(user),
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
  });
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;

  // password has select:false in the schema, so we ask for it explicitly
  const user = await User.findOne({ email }).select("+password");
  if (!user) return res.status(401).json({ message: "Invalid email or password." });

  if (!user.password) {
    return res.status(400).json({ message: "This account uses GitHub login." });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) return res.status(401).json({ message: "Invalid email or password." });
  if (user.isActive === false) {
    return res.status(403).json({ message: "Your account has been blocked. Contact support." });
  }

  user.lastLoginAt = new Date();
  await user.save();
  res.json({
    message: "Login successful 💖",
    token: generateToken(user),
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
  });
};

// GET /api/auth/me  (protected)
exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};

// PUT /api/auth/profile
exports.updateProfile = async (req, res) => {
  const updates = {};
  if (typeof req.body.name === "string") updates.name = req.body.name.trim();
  if (typeof req.body.avatar === "string") updates.avatar = req.body.avatar.trim();
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ message: "Provide a name or avatar to update." });
  }

  Object.assign(req.user, updates);
  await req.user.save();
  res.json({ message: "Profile updated ✨", user: req.user });
};

// GET /api/auth/github/callback: after GitHub login, send token to the React app
exports.githubCallback = (req, res) => {
  const token = generateToken(req.user);
  res.redirect(`${process.env.CLIENT_URL}/oauth-success?token=${token}`);
};