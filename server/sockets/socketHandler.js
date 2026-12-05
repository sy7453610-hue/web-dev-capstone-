// Purpose: Manage event viewers and private booking notifications over Socket.IO.
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const bookingEvents = require("../utils/bookingEvents");

module.exports = (io) => {
  const viewersByEvent = new Map();

  // Event browsing is public; a supplied token is verified before private-room access.
  io.use((socket, next) => {
    const header = socket.handshake.headers.authorization;
    const token = socket.handshake.auth?.token || header;
    if (!token) return next();

    try {
      const decoded = jwt.verify(token.replace(/^Bearer\s+/i, ""), process.env.JWT_SECRET);
      socket.data.userId = decoded.id;
      next();
    } catch (error) {
      next(new Error("Invalid socket token."));
    }
  });

  io.on("connection", (socket) => {
    socket.data.eventRooms = new Set();
    if (socket.data.userId) socket.join(`user:${socket.data.userId}`);

    const publishViewerCount = (eventId) => {
      const viewers = viewersByEvent.get(eventId);
      const count = viewers ? viewers.size : 0;
      io.to(`event:${eventId}`).emit("viewerCount", { eventId, count });
      if (count === 0) viewersByEvent.delete(eventId);
    };

    socket.on("joinEvent", (value) => {
      const eventId = typeof value === "string" ? value : value?.eventId;
      if (typeof eventId !== "string" || !mongoose.isValidObjectId(eventId)) return;

      const room = `event:${eventId}`;
      if (socket.data.eventRooms.has(room)) return;
      socket.data.eventRooms.add(room);
      socket.join(room);

      if (!viewersByEvent.has(eventId)) viewersByEvent.set(eventId, new Set());
      viewersByEvent.get(eventId).add(socket.id);
      publishViewerCount(eventId);
    });

    socket.on("leaveEvent", (value) => {
      const eventId = typeof value === "string" ? value : value?.eventId;
      if (typeof eventId !== "string") return;
      const room = `event:${eventId}`;
      if (!socket.data.eventRooms.delete(room)) return;

      socket.leave(room);
      viewersByEvent.get(eventId)?.delete(socket.id);
      publishViewerCount(eventId);
    });

    socket.on("disconnect", () => {
      for (const room of socket.data.eventRooms) {
        const eventId = room.slice("event:".length);
        viewersByEvent.get(eventId)?.delete(socket.id);
        publishViewerCount(eventId);
      }
    });
  });

  // Booking confirmation is emitted by the controller and delivered only to that user's room.
  bookingEvents.on("bookingConfirmed", ({ userId, bookingCode, eventTitle, seats }) => {
    io.to(`user:${userId}`).emit("notification", {
      type: "bookingConfirmed",
      message: `Your tickets for ${eventTitle} are confirmed!`,
      bookingCode,
      seats,
    });
  });
};
