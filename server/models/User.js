// Purpose: Define the Mongoose user model and account roles.
// Purpose: Define the Mongoose user model (roles: user / organizer / admin)
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    // Not required, because GitHub OAuth users have no password
    password: { type: String, minlength: 6, select: false },
    githubId: { type: String, unique: true, sparse: true },
    avatar: { type: String, default: "" },
    role: {
      type: String,
      enum: ["user", "organizer", "admin"],
      default: "user",
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);