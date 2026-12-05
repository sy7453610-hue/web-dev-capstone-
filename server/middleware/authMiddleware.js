// Purpose: Verify JWT credentials and attach the authenticated user.
// Purpose: protect = check login token, authorize = check user role (RBAC)
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Step 1: is the user logged in?
const protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith("Bearer ")) {
    token = req.headers.authorization.split(" ")[1];
  }
  if (!token) {
    return res.status(401).json({ message: "Not logged in. Token missing." });
  }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ message: "User no longer exists." });
    if (user.isActive === false) {
      return res.status(401).json({ message: "Your account has been blocked. Contact support." });
    }
    req.user = user; // available in all next controllers
    next();
  } catch (err) {
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

// Step 2: does the user have permission? Usage: authorize("admin", "organizer")
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: `Role '${req.user.role}' is not allowed to do this.` });
    }
    next();
  };
};

module.exports = { protect, authorize };