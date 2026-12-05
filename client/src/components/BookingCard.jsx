import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import api, { getApiErrorDetails } from "../services/api";
import EventArtwork from "./EventArtwork";
import brand from "../config/brand.json";

const BookingCard = ({ booking, onCancelled }) => {
  const [busy, setBusy] = useState(false);
  const event = booking.event || {};

  const cancelBooking = async () => {
    if (!window.confirm("Cancel this booking? The seats will be released.")) return;
    setBusy(true);
    try {
      await api.put(`/bookings/${booking._id}/cancel`);
      toast.success("Booking cancelled. Seats are available again.");
      onCancelled?.();
    } catch (error) {
      toast.error(getApiErrorDetails(error, "Could not cancel this booking.").message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="booking-card">
      <div className="booking-poster">
        <EventArtwork event={event} className="booking-artwork" />
      </div>
      <div className="booking-info">
        <span className={`status-pill status-${booking.status}`}>{booking.status}</span>
        <h3>{event.title || `${brand.BRAND_NAME} event`}</h3>
        <p>{event.date ? new Date(event.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Date coming soon"}</p>
        <p>{event.venue}{event.city ? ` · ${event.city}` : ""}</p>
        <p><strong>Seats:</strong> {booking.seats?.join(", ")}</p>
        <p className="booking-code">Ticket code: {booking.bookingCode}</p>
        {booking.status === "confirmed" && (
          <button className="text-button" type="button" onClick={() => document.getElementById(`qr-${booking._id}`)?.classList.toggle("qr-visible")}>
            Show e-ticket QR
          </button>
        )}
        {booking.status === "confirmed" && new Date(event.date) > new Date() && (
          <button className="text-button cancel-link" type="button" disabled={busy} onClick={cancelBooking}>
            {busy ? "Cancelling…" : "Cancel booking"}
          </button>
        )}
      </div>
      <div id={`qr-${booking._id}`} className="booking-qr">
        <QRCodeSVG value={booking.bookingCode || booking._id} size={112} bgColor="#F5F5F7" fgColor="#0A0A0F" />
        <small>Show at the door</small>
      </div>
    </article>
  );
};

export default BookingCard;
