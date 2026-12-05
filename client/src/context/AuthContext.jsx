import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api, { getApiErrorDetails, TOKEN_KEY } from "../services/api";
import { disconnectSocket } from "../services/socket";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    disconnectSocket();
  }, []);

  const loadUser = useCallback(async (nextToken) => {
    const savedToken = nextToken || localStorage.getItem(TOKEN_KEY);
    if (!savedToken) {
      setLoading(false);
      setUser(null);
      setToken(null);
      return null;
    }

    localStorage.setItem(TOKEN_KEY, savedToken);
    setToken(savedToken);
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user);
      return data.user;
    } catch (error) {
      if (error.response?.status === 401) clearSession();
      throw error;
    } finally {
      setLoading(false);
    }
  }, [clearSession]);

  const saveAuthResponse = useCallback((data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    return data.user;
  }, []);

  const login = useCallback(async (credentials) => {
    const { data } = await api.post("/auth/login", credentials);
    return saveAuthResponse(data);
  }, [saveAuthResponse]);

  const register = useCallback(async (details) => {
    const payload = {
      name: details.name,
      email: details.email,
      password: details.password,
      role: details.role === "organizer" ? "organizer" : "user",
    };

    try {
      const { data } = await api.post("/auth/register", payload);
      return saveAuthResponse(data);
    } catch (error) {
      if (error && typeof error === "object") {
        error.authDetails = getApiErrorDetails(error, "We couldn't create your account.");
      }
      throw error;
    }
  }, [saveAuthResponse]);

  const completeOAuth = useCallback(async (oauthToken) => {
    localStorage.setItem(TOKEN_KEY, oauthToken);
    setToken(oauthToken);
    return loadUser(oauthToken);
  }, [loadUser]);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  useEffect(() => {
    loadUser().catch((error) => {
      if (error.response?.status !== 401) console.error("Could not load the current user:", error.message);
    });
  }, [loadUser]);

  useEffect(() => {
    window.addEventListener("ticketpop:unauthorized", clearSession);
    return () => window.removeEventListener("ticketpop:unauthorized", clearSession);
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, token, loading, login, register, logout, loadUser, completeOAuth }),
    [user, token, loading, login, register, logout, loadUser, completeOAuth]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
};
