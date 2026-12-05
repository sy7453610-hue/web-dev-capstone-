// Purpose: Start the HTTP server and initialize Socket.IO.
// Purpose: Start the HTTP server, connect to the DB, attach Socket.IO
require("dotenv").config();
const http = require("http");
const { Server } = require("socket.io");
const app = require("./app");
const clientOrigins = require("./config/clientOrigins");
const connectDB = require("./config/db");
const registerSocketHandlers = require("./sockets/socketHandler");
const startExpiredSeatCleanup = require("./utils/cleanupExpiredLocks");

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: clientOrigins },
});
app.set("io", io); // controllers can use req.app.get("io") later
registerSocketHandlers(io);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  startExpiredSeatCleanup(io);
  server.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
});