import { useEffect } from "react";
import toast from "react-hot-toast";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "./Loader";

const ProtectedRoute = ({ children, roles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();
  const denied = Boolean(user && roles?.length && !roles.includes(user.role));
  const roleKey = roles?.join(",");

  useEffect(() => {
    if (denied) toast.error("Access denied");
  }, [denied, roleKey, user?._id]);

  if (loading) return <Loader fullPage label="Checking your ticket..." />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (denied) return <Navigate to="/" replace />;
  return children;
};

export default ProtectedRoute;
