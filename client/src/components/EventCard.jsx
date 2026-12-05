import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import EventArtwork from "./EventArtwork";

const categoryDetails = {
  Movie: { className: "poster-movie" },
  Concert: { className: "poster-concert" },
  Comedy: { className: "poster-comedy" },
  Workshop: { className: "poster-workshop" },
  Sports: { className: "poster-sports" },
};

const EventCard = ({ event, rank }) => {
  const [reduceMotion, setReduceMotion] = useState(() =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false
  );
  const category = categoryDetails[event.category] || { className: "poster-default" };
  const date = new Date(event.date);
  const isFillingFast =
    Number.isFinite(event.availableSeats) &&
    event.totalSeats > 0 &&
    event.availableSeats / event.totalSeats < 0.2;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(preference.matches);
    preference.addEventListener?.("change", updatePreference);
    return () => preference.removeEventListener?.("change", updatePreference);
  }, []);

  const poster = (
    <div className={`event-poster-wrap ${category.className}${rank ? " ranked-poster-wrap" : ""}`}>
      <EventArtwork event={event} className="event-poster" fallbackClassName="poster-fallback" />
      <div className="poster-topline">
        <time className="poster-date" dateTime={date.toISOString()}>
          <strong>{date.toLocaleDateString("en-IN", { day: "2-digit" })}</strong>
          <span>{date.toLocaleDateString("en-IN", { month: "short" }).toUpperCase()}</span>
        </time>
        <span className="poster-category">{event.category || "Event"}</span>
      </div>
      <div className="poster-gradient" />
      {rank && (
        <div className="poster-hover-details" aria-hidden="true">
          <div className="poster-rating"><span>★★★★★</span><small>Popular</small></div>
          {Number.isFinite(event.availableSeats) && (
            <span className="seats-badge">{event.availableSeats} left</span>
          )}
        </div>
      )}
      <div className="poster-copy">
        {isFillingFast && <span className="filling-fast">Filling fast</span>}
        <h3>{event.title}</h3>
        <p className="poster-city">{event.city}</p>
        {!rank && <div className="poster-rating" aria-label="Popular event, five stars"><span aria-hidden="true">★★★★★</span><small>Popular</small></div>}
        <div className="poster-meta">
          <span>From <strong>₹{Number(event.price || 0).toLocaleString("en-IN")}</strong></span>
          {!rank && Number.isFinite(event.availableSeats) && (
            <span className="seats-badge">{event.availableSeats} left</span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <motion.article
      className={rank ? "ranked-card" : "event-card poster-card"}
      whileHover={reduceMotion ? undefined : { y: -5 }}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.18 }}
    >
      {rank ? (
        <Link to={`/events/${event._id}`} className="ranked-item-link" aria-label={`Rank ${rank}: ${event.title}`}>
          <span className={`rank-number${rank >= 10 ? " rank-number-double" : ""}`} aria-hidden="true">{rank}</span>
          <div className="event-card poster-card ranked-poster-card">{poster}</div>
        </Link>
      ) : (
        <Link to={`/events/${event._id}`} className="event-card-link">{poster}</Link>
      )}
    </motion.article>
  );
};

export default EventCard;
