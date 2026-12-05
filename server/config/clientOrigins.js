// Purpose: Share the allowed frontend origins between HTTP and Socket.IO.
const localOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
];

const configuredOrigins = [process.env.CLIENT_URL, process.env.CLIENT_URLS]
  .filter(Boolean)
  .flatMap((originList) => originList.split(","))
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = [...new Set([...configuredOrigins, ...localOrigins])];
