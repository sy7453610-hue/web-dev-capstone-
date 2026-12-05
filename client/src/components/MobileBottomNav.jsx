import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const MobileBottomNav = () => {
  const { user } = useAuth();

  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <NavLink to="/" end><span aria-hidden="true">⌂</span><small>Home</small></NavLink>
      <NavLink to="/events"><span aria-hidden="true">⌕</span><small>Explore</small></NavLink>
      <NavLink to={user ? "/my-bookings" : "/login"}><span aria-hidden="true">▣</span><small>Tickets</small></NavLink>
      <NavLink to={user?.role === "admin" ? "/admin" : user?.role === "organizer" ? "/organizer" : user ? "/my-bookings" : "/login"}>
        <span aria-hidden="true">◉</span><small>{user ? "Account" : "Sign in"}</small>
      </NavLink>
    </nav>
  );
};

export default MobileBottomNav;
