// Purpose: Decouple booking domain events from their Socket.IO notifications.
const { EventEmitter } = require("events");

module.exports = new EventEmitter();
