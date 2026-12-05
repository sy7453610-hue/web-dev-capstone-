import axios from "axios";
import brand from "../config/brand.json";

export const TOKEN_KEY = "ticketpop_token";
export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const SERVER_UNREACHABLE_MESSAGE = brand.ERROR_STATE;

export const getApiErrorDetails = (error, fallbackMessage = "The request could not be completed. Please try again.") => {
  if (!error?.response) {
    return { message: SERVER_UNREACHABLE_MESSAGE, fieldErrors: {} };
  }

  const data = error.response.data || {};
  const errors = Array.isArray(data.errors) ? data.errors : [];
  const fieldErrors = {};

  errors.forEach((item) => {
    const field = item?.field || item?.path;
    const message = item?.message || item?.msg;
    if (field && message && !fieldErrors[field]) fieldErrors[field] = message;
  });

  return {
    message: data.message || errors[0]?.message || errors[0]?.msg || fallbackMessage,
    fieldErrors,
  };
};

const api = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY);
      window.dispatchEvent(new Event("ticketpop:unauthorized"));
    }
    return Promise.reject(error);
  }
);

export default api;
