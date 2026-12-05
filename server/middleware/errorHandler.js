// Purpose: Central place for 404 and server error responses
const notFound = (req, res, next) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
};

const errorHandler = (err, req, res, next) => {
  console.error("💥", err.message);

  let statusCode = err.statusCode || 500;
  if (err.name === "CastError") {
    statusCode = 400;
    return res.status(statusCode).json({ message: "Invalid ID format." });
  }
  if (err.name === "ValidationError") {
    const msg = Object.values(err.errors).map((e) => e.message)[0];
    return res.status(400).json({ message: msg });
  }
  if (err.code === 11000) {
    return res.status(400).json({ message: "Duplicate value. Already exists." });
  }
  res.status(statusCode).json({ message: statusCode >= 500 ? "Server error" : err.message || "Server error" });
};

module.exports = { notFound, errorHandler };