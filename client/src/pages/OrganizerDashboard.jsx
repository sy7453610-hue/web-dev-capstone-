import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import api, { getApiErrorDetails } from "../services/api";
import Loader from "../components/Loader";
import EventArtwork from "../components/EventArtwork";
import brand from "../config/brand.json";

const emptyForm = {
  title: "", description: "", category: "Concert", venue: "", city: "",
  date: "", price: "", posterUrl: "", totalSeats: "80",
};

const localDateTime = (date) => {
  const parsed = new Date(date);
  parsed.setMinutes(parsed.getMinutes() - parsed.getTimezoneOffset());
  return parsed.toISOString().slice(0, 16);
};

const OrganizerDashboard = () => {
  const [stats, setStats] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [attendeeEvent, setAttendeeEvent] = useState(null);
  const [attendees, setAttendees] = useState([]);

  const loadDashboard = useCallback(async () => {
    try {
      const [statsResponse, eventsResponse] = await Promise.all([
        api.get("/bookings/organizer/stats"),
        api.get("/events/my/list"),
      ]);
      setStats(statsResponse.data);
      setEvents(eventsResponse.data.events || []);
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't load your organizer dashboard.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const startEdit = (event) => {
    setEditingId(event._id);
    setForm({
      title: event.title,
      description: event.description,
      category: event.category,
      venue: event.venue,
      city: event.city,
      date: localDateTime(event.date),
      price: String(event.price),
      posterUrl: event.posterUrl || "",
      totalSeats: String(event.totalSeats),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submitEvent = async (event) => {
    event.preventDefault();
    const date = new Date(form.date);
    if (date <= new Date()) {
      toast.error("Choose a date in the future.");
      return;
    }
    if (Number(form.totalSeats) < 1 || Number(form.totalSeats) > 260) {
      toast.error("Seat count must be between 1 and 260.");
      return;
    }
    setBusy(true);
    const payload = {
      ...form,
      date: date.toISOString(),
      price: Number(form.price),
      totalSeats: Number(form.totalSeats),
    };
    try {
      if (editingId) {
        delete payload.totalSeats;
        await api.put(`/events/${editingId}`, payload);
        toast.success("Your event has been updated.");
      } else {
        await api.post("/events", payload);
        toast.success("Your event is published.");
      }
      setForm(emptyForm);
      setEditingId(null);
      await loadDashboard();
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't save that event.").message);
    } finally {
      setBusy(false);
    }
  };

  const deleteEvent = async (event) => {
    if (!window.confirm(`Delete "${event.title}"? Its bookings will be cancelled.`)) return;
    try {
      await api.delete(`/events/${event._id}`);
      toast.success("Event removed.");
      await loadDashboard();
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't delete this event.").message);
    }
  };

  const showAttendees = async (event) => {
    try {
      const { data } = await api.get(`/bookings/event/${event._id}`);
      setAttendeeEvent(event);
      setAttendees(data.attendees || []);
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't load the attendee list.").message);
    }
  };

  if (loading) return <Loader fullPage label="Setting up your dashboard…" />;

  return (
    <section className="page-shell page-section dashboard-page">
      <div className="dashboard-welcome"><div><span className="eyebrow">{brand.BRAND_NAME.toUpperCase()} FOR ORGANIZERS</span><h1>Organizer <span>studio</span></h1><p>Manage events, track attendance, and review your performance.</p></div><span className="dashboard-mark">V</span></div>

      <div className="stats-grid">
        <article className="stat-card stat-primary"><small>Your events</small><strong>{stats?.totals?.events || 0}</strong></article>
        <article className="stat-card stat-accent"><small>Tickets sold</small><strong>{stats?.totals?.ticketsSold || 0}</strong></article>
        <article className="stat-card stat-highlight"><small>Total revenue</small><strong>₹{Number(stats?.totals?.revenue || 0).toLocaleString("en-IN")}</strong></article>
        <article className="stat-card stat-ice"><small>Confirmed bookings</small><strong>{stats?.totals?.bookings || 0}</strong></article>
      </div>

      <div className="dashboard-columns">
        <section className="dashboard-panel chart-panel">
          <div className="panel-heading"><div><span className="eyebrow">PERFORMANCE</span><h2>Revenue by event</h2></div></div>
          {stats?.byEvent?.length ? (
            <div className="chart-wrap">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={stats.byEvent} margin={{ top: 8, right: 12, left: 0, bottom: 45 }}>
                  <CartesianGrid stroke="var(--line)" strokeDasharray="4 4" vertical={false} />
                  <XAxis dataKey="title" angle={-20} textAnchor="end" interval={0} height={65} tick={{ fill: "var(--muted)", fontSize: 11 }} />
                  <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} tickFormatter={(value) => `₹${value}`} />
                  <Tooltip formatter={(value) => [`₹${Number(value).toLocaleString("en-IN")}`, "Revenue"]} />
                  <Bar dataKey="revenue" fill="var(--accent)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <div className="chart-empty">Revenue data will appear after your first ticket sale.</div>}
        </section>
        <section className="dashboard-panel occupancy-panel">
          <div className="panel-heading"><div><span className="eyebrow">CAPACITY</span><h2>Occupancy</h2></div></div>
          {stats?.byEvent?.length ? stats.byEvent.map((item) => (
            <div className="occupancy-row" key={item.eventId}>
              <div><strong>{item.title}</strong><span>{item.ticketsSold} / {item.totalSeats} seats</span></div>
              <div className="progress-track"><span style={{ width: `${Math.min(item.occupancy, 100)}%` }} /></div>
              <small>{item.occupancy}%</small>
            </div>
          )) : <p className="muted">Create an event to see how full it gets.</p>}
        </section>
      </div>

      <section className="dashboard-panel event-manager">
        <div className="panel-heading"><div><span className="eyebrow">{editingId ? "EDIT EVENT" : "EVENT MANAGEMENT"}</span><h2>{editingId ? "Edit event" : "Create an event"}</h2></div></div>
        <form className="event-form" onSubmit={submitEvent}>
          <label>Event name<input required maxLength={120} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Enter event name" /></label>
          <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{["Movie", "Concert", "Comedy", "Workshop", "Sports", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label>Venue<input required value={form.venue} onChange={(event) => setForm({ ...form, venue: event.target.value })} placeholder="Venue name" /></label>
          <label>City<input required value={form.city} onChange={(event) => setForm({ ...form, city: event.target.value })} placeholder="Mumbai" /></label>
          <label>Date & time<input type="datetime-local" required value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} /></label>
          <label>Ticket price (₹)<input type="number" min="0" required value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label>
          <label>Seat capacity<input type="number" min="1" max="260" required disabled={Boolean(editingId)} value={form.totalSeats} onChange={(event) => setForm({ ...form, totalSeats: event.target.value })} /></label>
          <label>Poster image URL<input type="url" value={form.posterUrl} onChange={(event) => setForm({ ...form, posterUrl: event.target.value })} placeholder="https://…" /></label>
          <label className="form-wide">Event description<textarea required rows="3" maxLength={1500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Describe the event" /></label>
          <div className="form-wide form-buttons"><button className="button" type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Create event"}</button>{editingId && <button className="button button-soft" type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }}>Cancel edit</button>}</div>
        </form>
      </section>

      <section className="dashboard-panel">
        <div className="panel-heading"><div><span className="eyebrow">EVENTS</span><h2>Your events</h2></div></div>
        {events.length ? <div className="managed-events">
          {events.map((event) => {
            const statsForEvent = stats?.byEvent?.find((item) => String(item.eventId) === String(event._id));
            return <article className="managed-event" key={event._id}>
              <div className="managed-event-art"><EventArtwork event={event} className="managed-event-artwork" /></div>
              <div className="managed-event-info"><span className="eyebrow">{event.category} · {event.city}</span><h3>{event.title}</h3><p>{new Date(event.date).toLocaleDateString("en-IN", { dateStyle: "medium" })} · {statsForEvent?.ticketsSold || 0} tickets · ₹{Number(statsForEvent?.revenue || 0).toLocaleString("en-IN")}</p></div>
              <div className="managed-event-actions"><button className="button button-small button-soft" onClick={() => showAttendees(event)}>Attendees</button><button className="button button-small button-soft" onClick={() => startEdit(event)}>Edit</button><button className="text-button cancel-link" onClick={() => deleteEvent(event)}>Delete</button></div>
            </article>;
          })}
        </div> : <div className="empty-state compact-empty"><span className="empty-state-mark">V</span><h3>Create your first event to get started.</h3></div>}
      </section>

      {attendeeEvent && <div className="modal-backdrop" role="presentation" onClick={() => setAttendeeEvent(null)}>
        <section className="attendee-modal" role="dialog" aria-modal="true" aria-labelledby="attendee-title" onClick={(event) => event.stopPropagation()}>
          <button className="modal-close" aria-label="Close attendees" onClick={() => setAttendeeEvent(null)}>×</button>
          <span className="eyebrow">YOUR GUEST LIST</span><h2 id="attendee-title">{attendeeEvent.title}</h2>
          {attendees.length ? <div className="attendee-list">{attendees.map((booking) => <div className="attendee-row" key={booking._id}><span className="avatar">{booking.user?.name?.[0]?.toUpperCase() || "?"}</span><div><strong>{booking.user?.name}</strong><small>{booking.user?.email} · {booking.seats.join(", ")}</small></div><span className="attendee-code">{booking.bookingCode}</span></div>)}</div> : <p className="muted">No confirmed attendees yet.</p>}
        </section>
      </div>}
    </section>
  );
};

export default OrganizerDashboard;
