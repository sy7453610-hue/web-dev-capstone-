import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import brand from "../config/brand.json";
import Logo from "./Logo";

const Footer = () => (
  <footer className="site-footer">
    <div className="page-shell footer-inner">
      <div className="footer-brand-block">
        <Logo className="footer-brand" />
        <p>{brand.BRAND_TAGLINE}</p>
        <div className="footer-app-badges" aria-label="Mobile apps coming soon">
          <span><small>COMING SOON</small><strong>Google Play</strong></span>
          <span><small>COMING SOON</small><strong>App Store</strong></span>
        </div>
      </div>
      <div className="footer-column"><strong>Company</strong><Link to="/events">Explore events</Link><Link to="/signup">List an event</Link><Link to="/">About {brand.BRAND_NAME}</Link></div>
      <div className="footer-column"><strong>Support</strong><a href="mailto:hello@vibeo.example">Contact us</a><Link to="/my-bookings">My tickets</Link><Link to="/events">Help centre</Link></div>
      <div className="footer-column footer-social-column">
        <strong>Follow {brand.BRAND_NAME}</strong>
        <div className="footer-socials" aria-label="Social media">
          <a href="https://instagram.com" aria-label="Instagram" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="18" cy="6" r="1" /></svg></a>
          <a href="https://facebook.com" aria-label="Facebook" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8h4V3h-4a6 6 0 0 0-6 6v3H5v5h3v4h5v-4h4l1-5h-5V9a1 1 0 0 1 1-1z" /></svg></a>
          <a href="https://youtube.com" aria-label="YouTube" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 12s0-3.5-.5-5A2.5 2.5 0 0 0 19.7 5C18.2 4.5 12 4.5 12 4.5s-6.2 0-7.7.5A2.5 2.5 0 0 0 2.5 7C2 8.5 2 12 2 12s0 3.5.5 5A2.5 2.5 0 0 0 4.3 19c1.5.5 7.7.5 7.7.5s6.2 0 7.7-.5a2.5 2.5 0 0 0 1.8-2c.5-1.5.5-5 .5-5z" /><path d="m10 15 5-3-5-3z" /></svg></a>
        </div>
        <form className="footer-newsletter" onSubmit={(event) => {
          event.preventDefault();
          toast("Inbox vibes are on the way.");
        }}>
          <label htmlFor="footer-email">Get the best events in your inbox</label>
          <div><input id="footer-email" type="email" placeholder="Your email address" required /><button type="submit" aria-label="Join newsletter">Join</button></div>
        </form>
      </div>
      <small>© 2026 {brand.BRAND_NAME}. All rights reserved.</small>
    </div>
  </footer>
);

export default Footer;
