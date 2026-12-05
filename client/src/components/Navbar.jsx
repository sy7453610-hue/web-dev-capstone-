import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Logo from "./Logo";
import brand from "../config/brand.json";

const Navbar = () => {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [navSearchOpen, setNavSearchOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const [scrolled, setScrolled] = useState(false);
  const isHome = location.pathname === "/";
  const city = searchParams.get("city") || "";
  const cities = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Jaipur", "Kolkata"];

  useEffect(() => {
    const updateScroll = () => setScrolled(window.scrollY > 40);
    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateScroll);
  }, []);

  const chooseCity = (selectedCity) => {
    const params = new URLSearchParams(location.pathname === "/events" ? location.search : "");
    if (selectedCity) params.set("city", selectedCity);
    else params.delete("city");
    params.delete("page");
    const searchString = params.toString();
    navigate(searchString ? `/events?${searchString}` : "/events");
    setMenuOpen(false);
  };

  const signOut = () => {
    logout();
    setMenuOpen(false);
    navigate("/");
  };

  const submitSearch = (event) => {
    event.preventDefault();
    const params = new URLSearchParams(location.pathname === "/events" ? location.search : "");
    const query = navSearch.trim();
    if (query) params.set("search", query);
    else params.delete("search");
    params.delete("page");
    const searchString = params.toString();
    navigate(searchString ? `/events?${searchString}` : "/events");
    setNavSearchOpen(false);
    setMenuOpen(false);
  };

  const closeMenu = () => setMenuOpen(false);
  return (
    <header className={`site-header${isHome ? " header-home" : ""}${isHome && scrolled ? " header-scrolled" : ""}`}>
      <nav className="nav-shell" aria-label="Main navigation">
        <Logo onClick={closeMenu} />
        <div className={`nav-actions${menuOpen ? " nav-open" : ""}`}>
          <div className="nav-quick-tools">
            <label className="nav-city-picker"><span aria-hidden="true">⌖</span><select aria-label="Choose a city" value={city} onChange={(event) => chooseCity(event.target.value)}><option value="">All cities</option>{cities.map((item) => <option key={item}>{item}</option>)}</select></label>
            <button
              className="nav-search-link"
              type="button"
              aria-label={navSearchOpen ? "Close event search" : "Open event search"}
              aria-expanded={navSearchOpen}
              onClick={() => {
                setNavSearch(searchParams.get("search") || "");
                setNavSearchOpen((open) => !open);
              }}
            >
              ⌕
            </button>
            {navSearchOpen && (
              <form className="nav-search-popover" role="search" onSubmit={submitSearch}>
                <input
                  autoFocus
                  aria-label={brand.SEARCH_PLACEHOLDER}
                  placeholder={brand.SEARCH_PLACEHOLDER}
                  value={navSearch}
                  onChange={(event) => setNavSearch(event.target.value)}
                />
                <button className="button button-small" type="submit">Search</button>
              </form>
            )}
          </div>
          <div className={`nav-links${menuOpen ? " nav-open" : ""}`}>
            <NavLink to="/events" onClick={closeMenu}>Explore events</NavLink>
            {user && <NavLink to="/my-bookings" onClick={closeMenu}>My tickets</NavLink>}
            {user?.role === "organizer" && <NavLink to="/organizer" onClick={closeMenu}>Organizer</NavLink>}
            {user?.role === "admin" && <NavLink to="/admin" onClick={closeMenu}>Admin</NavLink>}
            {user ? (
              <div className="nav-user">
                <span className="avatar">{user.avatar ? <img src={user.avatar} alt="" /> : user.name?.[0]?.toUpperCase()}</span>
                <span className="nav-name">{user.name?.split(" ")[0]}</span>
                <button className="button button-small button-soft" onClick={signOut}>Log out</button>
              </div>
            ) : (
              <div className="nav-auth">
                <Link className="nav-login" to="/signup" onClick={closeMenu}>Join</Link>
                <Link className="button button-small nav-signin" to="/login" onClick={closeMenu}>Sign in</Link>
              </div>
            )}
          </div>
        </div>
        <button className="menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? "✕" : "☰"}
        </button>
      </nav>
    </header>
  );
};

export default Navbar;
