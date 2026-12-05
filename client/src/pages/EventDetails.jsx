import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getApiErrorDetails } from "../services/api";
import { getSocket } from "../services/socket";
import { useAuth } from "../context/AuthContext";
import Loader from "../components/Loader";
import SeatMap from "../components/SeatMap";
import EventArtwork from "../components/EventArtwork";
import brand from "../config/brand.json";

const EventDetails = () => {
  const { id } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [expiryBySeat, setExpiryBySeat] = useState({});
  const [viewerCount, setViewerCount] = useState(0);
  const [clock, setClock] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectedRef = useRef([]);
  const seatPanelRef = useRef(null);

  const setSelection = useCallback((seats) => {
    selectedRef.current = seats;
    setSelectedSeats(seats);
  }, []);

  useEffect(() => {
    let active = true;
    setError("");
    api.get(`/events/${id}`)
      .then(({ data }) => { if (active) setEvent(data.event); })
      .catch((requestError) => { if (active) setError(getApiErrorDetails(requestError, "We couldn't find this event.").message); });
    return () => { active = false; };
  }, [id]);

  useEffect(() => {
    const socket = getSocket(token);
    const join = () => socket.emit("joinEvent", id);
    const onSeatsUpdated = ({ eventId, seats, status }) => {
      if (String(eventId) !== id) return;
      setEvent((current) => current && ({
        ...current,
        seats: current.seats.map((seat) => seats.includes(seat.seatNumber) ? { ...seat, status } : seat),
      }));
    };
    const onViewerCount = ({ eventId, count }) => {
      if (String(eventId) === id) setViewerCount(count);
    };
    socket.on("connect", join);
    socket.on("seatsUpdated", onSeatsUpdated);
    socket.on("viewerCount", onViewerCount);
    if (socket.connected) join();
    return () => {
      socket.emit("leaveEvent", id);
      socket.off("connect", join);
      socket.off("seatsUpdated", onSeatsUpdated);
      socket.off("viewerCount", onViewerCount);
    };
  }, [id, token]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => () => {
    const heldSeats = selectedRef.current;
    if (heldSeats.length) {
      api.post("/bookings/release", { eventId: id, seats: heldSeats })
        .catch((error) => console.error("Could not release seats when leaving the event:", error.message));
    }
  }, [id]);

  const expiryTimes = Object.values(expiryBySeat).map((value) => new Date(value).getTime());
  const nearestExpiry = expiryTimes.length ? Math.min(...expiryTimes) : 0;
  const secondsLeft = nearestExpiry ? Math.max(0, Math.ceil((nearestExpiry - clock) / 1000)) : 0;
  const countdown = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(secondsLeft % 60).padStart(2, "0")}`;

  useEffect(() => {
    if (!selectedSeats.length || secondsLeft > 0) return;
    const expiredSeats = selectedSeats.filter((seat) => new Date(expiryBySeat[seat]).getTime() <= clock);
    if (!expiredSeats.length) return;

    api.post("/bookings/release", { eventId: id, seats: expiredSeats })
      .catch((error) => console.error("Could not release expired seats:", error.message));
    const remaining = selectedSeats.filter((seat) => !expiredSeats.includes(seat));
    setSelection(remaining);
    setExpiryBySeat((current) => Object.fromEntries(Object.entries(current).filter(([seat]) => remaining.includes(seat))));
    toast.error("Your 5-minute seat hold expired. Pick your seats again.");
  }, [clock, expiryBySeat, id, secondsLeft, selectedSeats, setSelection]);

  const seatsLeft = useMemo(
    () => event?.seats?.filter((seat) => seat.status === "available").length || 0,
    [event]
  );

  const toggleSeat = async (seatNumber) => {
    if (!user) {
      toast("Log in to select seats.");
      navigate("/login");
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (selectedSeats.includes(seatNumber)) {
        await api.post("/bookings/release", { eventId: id, seats: [seatNumber] });
        const remaining = selectedSeats.filter((seat) => seat !== seatNumber);
        setSelection(remaining);
        setExpiryBySeat((current) => {
          const next = { ...current };
          delete next[seatNumber];
          return next;
        });
      } else {
        const { data } = await api.post("/bookings/lock", { eventId: id, seats: [seatNumber] });
        setSelection([...selectedSeats, seatNumber]);
        setExpiryBySeat((current) => ({ ...current, [seatNumber]: data.lockedUntil }));
      }
    } catch (requestError) {
      toast.error(getApiErrorDetails(requestError, "That seat couldn't be held. Try another one.").message);
      if (requestError.response?.status === 409) {
        api.get(`/events/${id}`)
          .then(({ data }) => setEvent(data.event))
          .catch((refreshError) => console.error("Could not refresh the seat map:", refreshError.message));
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmBooking = async () => {
    if (!selectedSeats.length) return;
    setBusy(true);
    try {
      const { data } = await api.post("/bookings", { eventId: id, seats: selectedSeats });
      selectedRef.current = [];
      setSelectedSeats([]);
      setExpiryBySeat({});
      navigate("/booking/success", { state: { booking: data.booking, event } });
    } catch (requestError) {
      toast.error(getApiErrorDetails(requestError, "We couldn't confirm your tickets.").message);
    } finally {
      setBusy(false);
    }
  };

  const scrollToSeats = () => seatPanelRef.current?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    block: "start",
  });

  if (error) return <section className="page-shell page-section"><div className="inline-error">{error}</div><Link className="button button-soft" to="/events">Browse events</Link></section>;
  if (!event) return <Loader fullPage label="Finding the event…" />;

  return (
    <>
      <section className="event-detail-hero">
        <EventArtwork event={event} className="detail-backdrop" alt="" />
        <div className="detail-hero-tint" />
        <div className="page-shell detail-hero-content">
          <Link to="/events" className="detail-back-link">← All events</Link>
          <div className="detail-hero-main">
            <EventArtwork event={event} className="detail-hero-poster" fallbackClassName="detail-poster-fallback" />
            <div className="detail-hero-title">
              <span className="detail-hero-category">{event.category} <span>·</span> {event.city}</span>
              <h1>{event.title}</h1>
              <p><span aria-hidden="true">▦</span> {new Date(event.date).toLocaleString("en-IN", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}</p>
              <p><span aria-hidden="true">⌖</span> {event.venue}, {event.city}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="page-shell page-section event-detail-page">
        <div className="detail-info-grid">
          <section className="detail-about">
            <span className="eyebrow">THE GOOD STUFF</span>
            <h2>About this event</h2>
            <p>{event.description}</p>
            <div className="live-viewers"><span className="live-dot" /> {viewerCount} {viewerCount === 1 ? "person is" : "people are"} looking at this event right now</div>
          </section>
          <aside className="detail-info-card detail-booking-summary">
            <div className="detail-price">From <strong>₹{Number(event.price).toLocaleString("en-IN")}</strong> <span>/ ticket</span></div>
            <div className="detail-summary-row"><span>{selectedSeats.length || 0} {selectedSeats.length === 1 ? "seat" : "seats"} selected</span><strong>₹{(Number(event.price) * selectedSeats.length).toLocaleString("en-IN")}</strong></div>
            <div className="detail-info-row"><span aria-hidden="true">▦</span><div><small>DATE & TIME</small><strong>{new Date(event.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</strong></div></div>
            <div className="detail-info-row"><span aria-hidden="true">⌖</span><div><small>VENUE</small><strong>{event.venue}, {event.city}</strong></div></div>
            <div className="detail-info-row"><span aria-hidden="true">↗</span><div><small>ORGANIZED BY</small><strong>{event.organizer?.name || `${brand.BRAND_NAME} Events`}</strong></div></div>
            <p className="seats-remaining">{seatsLeft} seats still available</p>
            <button type="button" className="button detail-book-button" onClick={scrollToSeats}>{brand.MAIN_CTA} <span>→</span></button>
          </aside>
        </div>

        <section className="seat-booking-panel" id="seat-selection" ref={seatPanelRef}>
          <div className="section-heading">
            <div><span className="eyebrow">LIVE SEAT AVAILABILITY</span><h2>Choose your seats</h2></div>
            {selectedSeats.length > 0 && <div className="hold-timer">Held for <strong>{countdown}</strong></div>}
          </div>
          <p className="muted">Tap the seats you love. Your selection is held for 5 minutes while you confirm.</p>
          <SeatMap seats={event.seats} selectedSeats={selectedSeats} onToggle={toggleSeat} busy={busy} />
          <div className="booking-action">
            <div>{selectedSeats.length ? <><strong>{selectedSeats.length} {selectedSeats.length === 1 ? "seat" : "seats"} selected</strong><span> · ₹{(event.price * selectedSeats.length).toLocaleString("en-IN")} total</span></> : <span>Select seats to continue</span>}</div>
            <button className="button" disabled={!selectedSeats.length || busy} onClick={confirmBooking}>{busy ? "One moment…" : "Confirm booking →"}</button>
          </div>
        </section>
      </div>
      <div className="mobile-booking-bar">
        <div><small>STARTING FROM</small><strong>₹{Number(event.price).toLocaleString("en-IN")}</strong></div>
        <button className="button" onClick={scrollToSeats}>Book now <span>→</span></button>
      </div>
    </>
  );
};

export default EventDetails;
