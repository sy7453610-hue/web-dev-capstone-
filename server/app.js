// Purpose: Configure the Express app (middleware + routes)
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const passport = require("passport");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const { BRAND_NAME } = require("../client/src/config/brand.json");
const clientOrigins = require("./config/clientOrigins");
const { notFound, errorHandler } = require("./middleware/errorHandler");

require("./config/passport")();

const app = express();

app.set("trust proxy", 1);
app.use(helmet());
app.use(cors({ origin: clientOrigins, credentials: true }));
app.use(express.json());
app.use(morgan("dev"));
app.use(passport.initialize());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.get("/", (req, res) => {
  res.json({ message: `🎟️ ${BRAND_NAME} API is running!` });
});
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

app.use("/api", apiLimiter);
app.use("/api/auth", authLimiter);
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/admin", require("./routes/adminRoutes"));
// Next phases:
app.use("/api/events", require("./routes/eventRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;