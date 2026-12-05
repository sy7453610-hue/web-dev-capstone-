import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import BookingCard from "../components/BookingCard";
import Loader from "../components/Loader";
import api, { getApiErrorDetails } from "../services/api";
import { getSocket } from "../services/socket";

const MyBookings = () => {
  const { token } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadBookings = useCallback(async () => {
    setError("");
    try {
      const { data } = await api.get("/bookings/my");
      setBookings(data.bookings || []);
    } catch (requestError) {
      setError(getApiErrorDetails(requestError, "We couldn't load your tickets.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadBookings(); }, [loadBookings]);

  useEffect(() => {
    const socket = getSocket(token);
    const onNotification = (notification) => {
      toast.success(notification.message || "Your ticket has a little update!");
      loadBookings();
    };
    socket.on("notification", onNotification);
    return () => socket.off("notification", onNotification);
  }, [loadBookings, token]);

  if (loading) return <Loader fullPage label="Gathering your tickets…" />;

  return (
    <section className="page-shell page-section">
      <div className="page-title"><span className="eyebrow">YOUR BOOKINGS</span><h1>My <span>tickets</span></h1><p>View your upcoming events and e-tickets.</p></div>
      {error && <div className="inline-error" role="alert">{error}<button className="text-button" onClick={loadBookings}>Try again</button></div>}
      {!error && bookings.length === 0 ? (
        <div className="empty-state"><span className="empty-state-mark">V</span><h2>No tickets yet</h2><p>Find your next show and make it a night.</p><a className="button" href="/events">Explore events</a></div>
      ) : (
        <div className="booking-list">{bookings.map((booking) => <BookingCard key={booking._id} booking={booking} onCancelled={loadBookings} />)}</div>
      )}
    </section>
  );
};

export default MyBookings;
