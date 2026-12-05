// Purpose: Create or promote a database account to administrator.
require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const connectDB = require("../config/db");

const readSettings = () => {
  const args = process.argv.slice(2);
  const options = {};
  const positional = [];
  args.forEach((arg) => {
    const match = arg.match(/^--(name|email|password)=(.*)$/);
    if (match) options[match[1]] = match[2];
    else positional.push(arg);
  });
  return {
    name: process.env.ADMIN_NAME || options.name || positional[0],
    email: process.env.ADMIN_EMAIL || options.email || positional[1],
    password: process.env.ADMIN_PASSWORD || options.password || positional[2],
  };
};

const run = async () => {
  const { name, email, password } = readSettings();
  if (!name || !email || !password) {
    throw new Error("Provide ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD, or pass name, email, and password arguments.");
  }
  if (password.length < 8) throw new Error("Admin password must contain at least 8 characters.");

  await connectDB();
  const normalizedEmail = email.trim().toLowerCase();
  const hashedPassword = await bcrypt.hash(password, 12);
  let user = await User.findOne({ email: normalizedEmail });
  const created = !user;

  if (user) {
    user.name = name.trim();
    user.password = hashedPassword;
    user.role = "admin";
    user.isActive = true;
    await user.save();
  } else {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "admin",
      isActive: true,
    });
  }

  console.log(`Admin ${created ? "created" : "promoted"}: ${user.email}`);
};

run()
  .catch((error) => {
    console.error("Could not create admin:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
