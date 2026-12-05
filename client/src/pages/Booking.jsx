import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import api, { getApiErrorDetails } from "../services/api";
import Loader from "../components/Loader";
import brand from "../config/brand.json";

const Booking = () => {
  const { id } = useParams();
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const [ticket, setTicket] = useState(location.state?.booking || null);
  const [event, setEvent] = useState(location.state?.event || null);
  const [loading, setLoading] = useState(!location.state?.booking);
  const [error, setError] = useState("");

  useEffect(() => {
    if (ticket) return;
    let active = true;
    api.get("/bookings/my")
      .then(({ data }) => {
        const found = (data.bookings || []).find((booking) => booking._id === id);
        if (!found) throw new Error("We couldn't find that ticket.");
        if (active) {
          setTicket(found);
          setEvent(found.event);
        }
      })
      .catch((requestError) => {
        const message = requestError.response || requestError.request
          ? getApiErrorDetails(requestError).message
          : requestError.message;
        if (active) setError(message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, ticket]);

  if (loading) return <Loader fullPage label="Getting your e-ticket ready…" />;
  if (error || !ticket) return <section className="page-shell page-section"><div className="inline-error">{error || "Ticket not found."}</div><Link to="/my-bookings" className="button">My tickets</Link></section>;

  return (
    <section className="page-shell page-section success-page">
      <motion.div className="success-confetti" initial={reduceMotion ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 180 }}>
        <span className="success-emoji">✓</span>
        <span className="success-sparkle sparkle-one">+</span><span className="success-sparkle sparkle-two">+</span>
        <span className="eyebrow">IT'S OFFICIAL</span>
        <h1>Booking confirmed!</h1>
        <p className="muted">{brand.BOOKING_CONFIRMATION}</p>
        <article className="ticket-pass">
          <div className="ticket-pass-info">
            <span className="ticket-brand">{brand.BRAND_NAME.toUpperCase()} · E-TICKET</span>
            <h2>{event?.title || `Your ${brand.BRAND_NAME} event`}</h2>
            <p>{event?.date ? new Date(event.date).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" }) : "Date coming soon"}</p>
            <p>{event?.venue}{event?.city ? ` · ${event.city}` : ""}</p>
            <p><strong>Seats:</strong> {ticket.seats?.join(", ")}</p>
            <span className="ticket-code">{ticket.bookingCode}</span>
          </div>
          <div className="ticket-qr"><QRCodeSVG value={ticket.bookingCode || ticket._id} size={138} bgColor="#F5F5F7" fgColor="#0A0A0F" /><small>Scan at the venue</small></div>
        </article>
        <div className="success-actions"><Link className="button" to="/my-bookings">View my tickets</Link><Link className="button button-soft" to="/events">Explore events</Link></div>
      </motion.div>
    </section>
  );
};

export default Booking;
