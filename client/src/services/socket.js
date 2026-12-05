import { io } from "socket.io-client";
import { API_URL } from "./api";

const socketURL =
  import.meta.env.VITE_SOCKET_URL ||
  API_URL.replace(/\/api\/?$/, "").replace(/\/+$/, "");

let socket;
let currentToken;

export const getSocket = (token = localStorage.getItem("ticketpop_token")) => {
  if (!socket) {
    socket = io(socketURL, { autoConnect: false });
    currentToken = token;
  } else if (currentToken !== token) {
    if (socket.connected) socket.disconnect();
    currentToken = token;
  }

  socket.auth = token ? { token } : {};
  if (!socket.connected) socket.connect();
  return socket;
};

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = undefined;
  currentToken = undefined;
};
