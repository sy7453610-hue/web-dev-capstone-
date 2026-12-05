// Purpose: Generate signed JWTs for authenticated sessions.
// Purpose: Create a signed JWT (the "ticket") for a user
const jwt = require("jsonwebtoken");

const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, role: user.role }, // data stored inside the token
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

module.exports = generateToken;