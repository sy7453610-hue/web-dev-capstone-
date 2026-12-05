import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import api, { getApiErrorDetails } from "../services/api";
import { useAuth } from "../context/AuthContext";
import brand from "../config/brand.json";
import "../styles/admin-dashboard.css";

const tabs = [
  { id: "overview", label: "Overview", icon: "◫" },
  { id: "users", label: "Users", icon: "♙" },
  { id: "events", label: "Events", icon: "▣" },
  { id: "bookings", label: "Bookings", icon: "▤" },
  { id: "analytics", label: "Analytics", icon: "⌁" },
  { id: "activity", label: "Activity log", icon: "◷" },
];
const categories = ["Movie", "Concert", "Comedy", "Workshop", "Sports", "Other"];
const chartColors = ["#FF2E4D", "#FFB020", "#F5F5F7", "#FF5E7E", "#A9A9BB", "#E68B32"];
const emptyEventForm = {
  title: "", description: "", category: "Concert", venue: "", city: "",
  date: "", price: "", posterUrl: "",
};

const formatDate = (value) => value
  ? new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium" })
  : "—";
const formatDateTime = (value) => value
  ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
  : "Never";
const formatMoney = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;
const initials = (name = "") => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
const localDateTime = (value) => {
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
};
const queryString = (params) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== "" && value !== null && value !== undefined) query.set(key, value);
  });
  return query.toString();
};

const useDebouncedValue = (value, delay = 350) => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
};

const TableState = ({ loading, error, retry, children }) => {
  if (loading) {
    return <div className="admin-skeleton-list" aria-label="Loading dashboard data">
      {Array.from({ length: 5 }, (_, index) => <span className="admin-skeleton" key={index} />)}
    </div>;
  }
  if (error) {
    return <div className="admin-empty-state" role="alert">
      <strong>We couldn&apos;t load this section.</strong>
      <span>{error}</span>
      <button className="admin-button admin-button-muted" type="button" onClick={retry}>Retry</button>
    </div>;
  }
  return children;
};

const EmptyRow = ({ columns, message }) => (
  <tr><td className="admin-empty-cell" colSpan={columns}>{message}</td></tr>
);

const Pager = ({ data, onPage }) => {
  const page = data?.page || 1;
  const pages = Math.max(data?.pages || 1, 1);
  return (
    <div className="admin-pager">
      <span>{data?.total || 0} records · Page {page} of {pages}</span>
      <div>
        <button type="button" className="admin-button admin-button-muted" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button type="button" className="admin-button admin-button-muted" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
};

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("overview");
  const [loading, setLoading] = useState({});
  const [errors, setErrors] = useState({});
  const [retryVersions, setRetryVersions] = useState({});
  const [stats, setStats] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [usersData, setUsersData] = useState({ users: [], total: 0, page: 1, pages: 0 });
  const [eventsData, setEventsData] = useState({ events: [], total: 0, page: 1, pages: 0 });
  const [bookingsData, setBookingsData] = useState({ bookings: [], total: 0, page: 1, pages: 0 });
  const [auditData, setAuditData] = useState({ logs: [], total: 0, page: 1, pages: 0 });
  const [userSearchInput, setUserSearchInput] = useState("");
  const [userRole, setUserRole] = useState("");
  const [userStatus, setUserStatus] = useState("");
  const [userPage, setUserPage] = useState(1);
  const [eventSearchInput, setEventSearchInput] = useState("");
  const [eventCategory, setEventCategory] = useState("");
  const [eventStatus, setEventStatus] = useState("");
  const [eventPage, setEventPage] = useState(1);
  const [bookingSearchInput, setBookingSearchInput] = useState("");
  const [bookingStatus, setBookingStatus] = useState("");
  const [bookingFrom, setBookingFrom] = useState("");
  const [bookingTo, setBookingTo] = useState("");
  const [bookingPage, setBookingPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const [userSearch, setUserSearch] = useState("");
  const [eventSearch, setEventSearch] = useState("");
  const [bookingSearch, setBookingSearch] = useState("");
  const [userDetails, setUserDetails] = useState(null);
  const [userDetailsLoading, setUserDetailsLoading] = useState(false);
  const [userDetailsError, setUserDetailsError] = useState("");
  const [confirmAction, setConfirmAction] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [eventForm, setEventForm] = useState(emptyEventForm);
  const [eventSaveBusy, setEventSaveBusy] = useState(false);

  const debouncedUserSearch = useDebouncedValue(userSearchInput);
  const debouncedEventSearch = useDebouncedValue(eventSearchInput);
  const debouncedBookingSearch = useDebouncedValue(bookingSearchInput);

  useEffect(() => setUserSearch(debouncedUserSearch), [debouncedUserSearch]);
  useEffect(() => setEventSearch(debouncedEventSearch), [debouncedEventSearch]);
  useEffect(() => setBookingSearch(debouncedBookingSearch), [debouncedBookingSearch]);

  const loadSection = useCallback(async (key, request, setData) => {
    setLoading((current) => ({ ...current, [key]: true }));
    setErrors((current) => ({ ...current, [key]: "" }));
    try {
      const { data } = await request();
      setData(data);
    } catch (error) {
      const message = getApiErrorDetails(error, `We couldn't load ${key}.`).message;
      setErrors((current) => ({ ...current, [key]: message }));
    } finally {
      setLoading((current) => ({ ...current, [key]: false }));
    }
  }, []);

  const retrySection = useCallback((key) => {
    setRetryVersions((current) => ({ ...current, [key]: (current[key] || 0) + 1 }));
  }, []);
  const refreshSections = useCallback((keys) => {
    setRetryVersions((current) => keys.reduce((next, key) => ({
      ...next,
      [key]: (next[key] || 0) + 1,
    }), current));
  }, []);

  useEffect(() => {
    if (activeTab === "overview") loadSection("overview", () => api.get("/admin/stats"), setStats);
  }, [activeTab, loadSection, retryVersions.overview]);

  useEffect(() => {
    if (activeTab !== "users") return;
    const params = queryString({ page: userPage, limit: 20, search: userSearch, role: userRole, status: userStatus });
    loadSection("users", () => api.get(`/admin/users?${params}`), setUsersData);
  }, [activeTab, loadSection, retryVersions.users, userPage, userSearch, userRole, userStatus]);

  useEffect(() => {
    if (activeTab !== "events") return;
    const params = queryString({ page: eventPage, limit: 20, search: eventSearch, category: eventCategory, status: eventStatus });
    loadSection("events", () => api.get(`/admin/events?${params}`), setEventsData);
  }, [activeTab, eventCategory, eventPage, eventSearch, eventStatus, loadSection, retryVersions.events]);

  useEffect(() => {
    if (activeTab !== "bookings") return;
    const params = queryString({
      page: bookingPage, limit: 20, status: bookingStatus, from: bookingFrom, to: bookingTo, search: bookingSearch,
    });
    loadSection("bookings", () => api.get(`/admin/bookings?${params}`), setBookingsData);
  }, [activeTab, bookingFrom, bookingPage, bookingSearch, bookingStatus, bookingTo, loadSection, retryVersions.bookings]);

  useEffect(() => {
    if (activeTab === "analytics") loadSection("analytics", () => api.get("/admin/analytics"), setAnalytics);
  }, [activeTab, loadSection, retryVersions.analytics]);

  useEffect(() => {
    if (activeTab !== "activity") return;
    const params = queryString({ page: auditPage, limit: 25 });
    loadSection("activity", () => api.get(`/admin/audit-logs?${params}`), setAuditData);
  }, [activeTab, auditPage, loadSection, retryVersions.activity]);

  const downloadCsv = async (type) => {
    try {
      const { data } = await api.get(`/admin/export/${type}.csv`, { responseType: "blob" });
      const url = URL.createObjectURL(data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${brand.BRAND_NAME.toLowerCase()}-${type}.csv`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`${type === "users" ? "Users" : "Bookings"} CSV downloaded.`);
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't export this CSV.").message);
    }
  };

  // Keep destructive API calls behind one shared confirmation modal.
  const confirm = async () => {
    if (!confirmAction) return;
    setConfirmBusy(true);
    try {
      await confirmAction.run();
      setConfirmAction(null);
    } catch (error) {
      toast.error(getApiErrorDetails(error, "The action could not be completed.").message);
    } finally {
      setConfirmBusy(false);
    }
  };

  const changeRole = (target, role) => {
    if (role === target.role) return;
    setConfirmAction({
      title: "Change account role?",
      body: `Change ${target.name}'s role from ${target.role} to ${role}?`,
      confirmLabel: "Change role",
      run: async () => {
        await api.put(`/admin/users/${target._id}/role`, { role });
        toast.success("Account role updated.");
        refreshSections(["users", "overview"]);
      },
    });
  };

  const changeUserStatus = (target) => {
    const isActive = target.isActive === false;
    setConfirmAction({
      title: isActive ? "Unblock this account?" : "Block this account?",
      body: isActive
        ? `${target.name} will be able to sign in again.`
        : `${target.name} will lose access to ${brand.BRAND_NAME} until unblocked.`,
      confirmLabel: isActive ? "Unblock account" : "Block account",
      run: async () => {
        await api.put(`/admin/users/${target._id}/status`, { isActive });
        toast.success(isActive ? "Account unblocked." : "Account blocked.");
        refreshSections(["users", "overview"]);
      },
    });
  };

  const deleteUser = (target) => setConfirmAction({
    title: "Delete this account?",
    body: `Delete ${target.name}? Confirmed bookings will be cancelled. Organizer events with confirmed upcoming bookings cannot be removed.`,
    confirmLabel: "Delete account",
    run: async () => {
      await api.delete(`/admin/users/${target._id}`);
      toast.success("Account deleted.");
      refreshSections(["users", "overview"]);
    },
  });

  const openUserDetails = async (target) => {
    setUserDetails({ user: target, bookings: [], bookingSummary: null });
    setUserDetailsLoading(true);
    setUserDetailsError("");
    try {
      const { data } = await api.get(`/admin/users/${target._id}`);
      setUserDetails(data);
    } catch (error) {
      setUserDetailsError(getApiErrorDetails(error, "We couldn't load this user's details.").message);
    } finally {
      setUserDetailsLoading(false);
    }
  };

  const toggleFeatured = async (event) => {
    try {
      await api.put(`/admin/events/${event._id}/featured`, { featured: !event.featured });
      toast.success(event.featured ? "Event removed from featured." : "Event featured on Home.");
      retrySection("events");
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't update this event.").message);
    }
  };

  const cancelEvent = (event) => setConfirmAction({
    title: "Cancel this event?",
    body: `Cancel "${event.title}"? Confirmed bookings will be cancelled and all seats released.`,
    confirmLabel: "Cancel event",
    run: async () => {
      await api.put(`/admin/events/${event._id}/status`, { status: "cancelled" });
      toast.success("Event cancelled and seats released.");
      refreshSections(["events", "overview"]);
    },
  });

  const deleteEvent = (event) => setConfirmAction({
    title: "Delete this event?",
    body: `Delete "${event.title}" and cancel its bookings?`,
    confirmLabel: "Delete event",
    run: async () => {
      await api.delete(`/admin/events/${event._id}`);
      toast.success("Event deleted.");
      refreshSections(["events", "overview"]);
    },
  });

  const cancelBooking = (booking) => setConfirmAction({
    title: "Cancel this booking?",
    body: `Cancel ${booking.bookingCode} and release its seats?`,
    confirmLabel: "Cancel booking",
    run: async () => {
      await api.put(`/admin/bookings/${booking._id}/cancel`);
      toast.success("Booking cancelled and seats released.");
      refreshSections(["bookings", "overview"]);
    },
  });

  const startEditEvent = (event) => {
    setEditingEvent(event);
    setEventForm({
      title: event.title,
      description: event.description,
      category: event.category,
      venue: event.venue,
      city: event.city,
      date: localDateTime(event.date),
      price: String(event.price),
      posterUrl: event.posterUrl || "",
    });
  };

  const saveEvent = async (event) => {
    event.preventDefault();
    const date = new Date(eventForm.date);
    if (date <= new Date()) {
      toast.error("Choose a future event date.");
      return;
    }
    setEventSaveBusy(true);
    try {
      await api.put(`/events/${editingEvent._id}`, {
        ...eventForm,
        date: date.toISOString(),
        price: Number(eventForm.price),
      });
      toast.success("Event details saved.");
      setEditingEvent(null);
      refreshSections(["events", "overview"]);
    } catch (error) {
      toast.error(getApiErrorDetails(error, "We couldn't save the event.").message);
    } finally {
      setEventSaveBusy(false);
    }
  };

  const signOut = () => {
    logout();
    toast.success("Signed out.");
    navigate("/");
  };

  const renderOverview = () => {
    const totals = stats?.totals || {};
    const cards = [
      { label: "Users", value: totals.users, icon: "♙", tone: "red" },
      { label: "Events", value: totals.events, icon: "▣", tone: "white" },
      { label: "Confirmed bookings", value: totals.confirmedBookings, icon: "▤", tone: "gold" },
      { label: "Tickets sold", value: totals.ticketsSold, icon: "⌑", tone: "pink" },
      { label: "Total revenue", value: formatMoney(totals.revenue), icon: "₹", tone: "gold" },
      { label: "Today's revenue", value: formatMoney(stats?.today?.revenue), icon: "↗", tone: "red" },
    ];
    return (
      <>
        <div className="admin-stat-grid">
          {cards.map((card) => <article className={`admin-stat-card tone-${card.tone}`} key={card.label}>
            <span className="admin-stat-icon" aria-hidden="true">{card.icon}</span>
            <span>{card.label}</span>
            <strong>{card.value ?? "—"}</strong>
          </article>)}
        </div>
        <div className="admin-attention-strip">
          <strong>Needs attention</strong>
          <span>{stats?.needsAttention?.blockedUsers || 0} blocked users</span>
          <span>{stats?.needsAttention?.cancelledEvents || 0} cancelled events</span>
          <span>{stats?.today?.bookings || 0} bookings today</span>
        </div>
        <section className="admin-panel">
          <div className="admin-section-heading"><div><span className="admin-eyebrow">LATEST ACTIVITY</span><h2>Recent bookings</h2></div><button className="admin-text-button" type="button" onClick={() => setActiveTab("bookings")}>All bookings →</button></div>
          <div className="admin-table-scroll">
            <table className="admin-data-table">
              <thead><tr><th>Booking</th><th>Customer</th><th>Event</th><th>Seats</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>{stats?.latestBookings?.length ? stats.latestBookings.map((booking) => (
                <tr key={booking._id}>
                  <td className="admin-code">{booking.bookingCode}</td><td>{booking.user?.name || "Removed user"}</td>
                  <td>{booking.event?.title || "Removed event"}</td><td>{booking.seats.join(", ")}</td>
                  <td>{formatMoney(booking.totalAmount)}</td><td><span className={`admin-badge status-${booking.status}`}>{booking.status}</span></td>
                  <td>{formatDate(booking.createdAt)}</td>
                </tr>
              )) : <EmptyRow columns={7} message="No bookings have been recorded yet." />}</tbody>
            </table>
          </div>
        </section>
      </>
    );
  };

  const renderUsers = () => (
    <section className="admin-panel">
      <div className="admin-section-heading"><div><span className="admin-eyebrow">ACCOUNT CONTROL</span><h2>Users</h2></div><button className="admin-button admin-button-muted" type="button" onClick={() => downloadCsv("users")}>↓ Export CSV</button></div>
      <div className="admin-filter-bar">
        <input aria-label="Search users by name or email" placeholder="Search name or email" value={userSearchInput} onChange={(event) => { setUserSearchInput(event.target.value); setUserPage(1); }} />
        <select aria-label="Filter users by role" value={userRole} onChange={(event) => { setUserRole(event.target.value); setUserPage(1); }}><option value="">All roles</option><option value="user">User</option><option value="organizer">Organizer</option><option value="admin">Admin</option></select>
        <select aria-label="Filter users by status" value={userStatus} onChange={(event) => { setUserStatus(event.target.value); setUserPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="blocked">Blocked</option></select>
      </div>
      <TableState loading={loading.users} error={errors.users} retry={() => retrySection("users")}>
        <div className="admin-table-scroll">
          <table className="admin-data-table">
            <thead><tr><th>Person</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th>Last login</th><th>Actions</th></tr></thead>
            <tbody>{usersData.users.length ? usersData.users.map((person) => {
              const isSelf = String(person._id) === String(user?._id);
              return <tr key={person._id}>
                <td><span className="admin-person"><span className="admin-initials">{initials(person.name)}</span><strong>{person.name}</strong></span></td>
                <td>{person.email}</td>
                <td><select className="admin-inline-select" aria-label={`Change role for ${person.name}`} value={person.role} disabled={isSelf} onChange={(event) => changeRole(person, event.target.value)}><option value="user">User</option><option value="organizer">Organizer</option><option value="admin">Admin</option></select></td>
                <td><span className={`admin-badge ${person.isActive === false ? "status-blocked" : "status-active"}`}>{person.isActive === false ? "Blocked" : "Active"}</span></td>
                <td>{formatDate(person.createdAt)}</td><td>{formatDateTime(person.lastLoginAt)}</td>
                <td><div className="admin-row-actions">
                  <button type="button" className="admin-icon-button" aria-label={`View ${person.name} details`} onClick={() => openUserDetails(person)}>View</button>
                  <button type="button" className="admin-icon-button" disabled={isSelf} onClick={() => changeUserStatus(person)}>{person.isActive === false ? "Unblock" : "Block"}</button>
                  <button type="button" className="admin-icon-button danger" disabled={isSelf} onClick={() => deleteUser(person)}>Delete</button>
                </div></td>
              </tr>;
            }) : <EmptyRow columns={7} message="No users match these filters." />}</tbody>
          </table>
        </div>
        <Pager data={usersData} onPage={setUserPage} />
      </TableState>
    </section>
  );

  const renderEvents = () => (
    <section className="admin-panel">
      <div className="admin-section-heading"><div><span className="admin-eyebrow">CATALOG CONTROL</span><h2>Events</h2></div></div>
      <div className="admin-filter-bar">
        <input aria-label="Search events" placeholder="Search title, venue or city" value={eventSearchInput} onChange={(event) => { setEventSearchInput(event.target.value); setEventPage(1); }} />
        <select aria-label="Filter by category" value={eventCategory} onChange={(event) => { setEventCategory(event.target.value); setEventPage(1); }}><option value="">All categories</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
        <select aria-label="Filter by event status" value={eventStatus} onChange={(event) => { setEventStatus(event.target.value); setEventPage(1); }}><option value="">All statuses</option><option value="upcoming">Upcoming</option><option value="cancelled">Cancelled</option><option value="completed">Completed</option></select>
      </div>
      <TableState loading={loading.events} error={errors.events} retry={() => retrySection("events")}>
        <div className="admin-table-scroll">
          <table className="admin-data-table admin-event-table">
            <thead><tr><th>Event</th><th>Organizer</th><th>Date</th><th>Seats sold</th><th>Revenue</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{eventsData.events.length ? eventsData.events.map((event) => (
              <tr key={event._id}>
                <td><span className="admin-event-cell">{event.posterUrl ? <img src={event.posterUrl} alt="" loading="lazy" decoding="async" /> : <span className="admin-event-placeholder">V</span>}<span><strong>{event.title}</strong><small>{event.category} · {event.city}</small></span></span></td>
                <td>{event.organizer?.name || "Unknown"}</td><td>{formatDateTime(event.date)}</td>
                <td><span className="admin-seat-count">{event.ticketsSold} / {event.totalSeats}</span><span className="admin-progress"><i style={{ width: `${Math.min(100, (event.ticketsSold / Math.max(event.totalSeats, 1)) * 100)}%` }} /></span></td>
                <td>{formatMoney(event.revenue)}</td><td><span className={`admin-badge status-${event.status}`}>{event.status}</span></td>
                <td><div className="admin-row-actions">
                  <button type="button" className={`admin-icon-button featured-toggle${event.featured ? " is-featured" : ""}`} aria-label={`${event.featured ? "Remove" : "Mark"} ${event.title} as featured`} aria-pressed={Boolean(event.featured)} onClick={() => toggleFeatured(event)}>{event.featured ? "★ Featured" : "☆ Feature"}</button>
                  <button type="button" className="admin-icon-button" onClick={() => startEditEvent(event)}>Edit</button>
                  {event.status === "upcoming" && <button type="button" className="admin-icon-button danger" onClick={() => cancelEvent(event)}>Cancel</button>}
                  <button type="button" className="admin-icon-button danger" onClick={() => deleteEvent(event)}>Delete</button>
                  <a className="admin-icon-button" href={`/events/${event._id}`} target="_blank" rel="noreferrer">Public page</a>
                </div></td>
              </tr>
            )) : <EmptyRow columns={7} message="No events match these filters." />}</tbody>
          </table>
        </div>
        <Pager data={eventsData} onPage={setEventPage} />
      </TableState>
    </section>
  );

  const renderBookings = () => (
    <section className="admin-panel">
      <div className="admin-section-heading"><div><span className="admin-eyebrow">TICKET RECORDS</span><h2>Bookings</h2></div><button className="admin-button admin-button-muted" type="button" onClick={() => downloadCsv("bookings")}>↓ Export CSV</button></div>
      <div className="admin-filter-bar admin-booking-filters">
        <input aria-label="Search booking code" placeholder="Search booking code" value={bookingSearchInput} onChange={(event) => { setBookingSearchInput(event.target.value); setBookingPage(1); }} />
        <select aria-label="Filter bookings by status" value={bookingStatus} onChange={(event) => { setBookingStatus(event.target.value); setBookingPage(1); }}><option value="">All statuses</option><option value="confirmed">Confirmed</option><option value="pending">Pending</option><option value="cancelled">Cancelled</option></select>
        <label>From<input aria-label="Bookings from date" type="date" value={bookingFrom} onChange={(event) => { setBookingFrom(event.target.value); setBookingPage(1); }} /></label>
        <label>To<input aria-label="Bookings to date" type="date" value={bookingTo} onChange={(event) => { setBookingTo(event.target.value); setBookingPage(1); }} /></label>
      </div>
      <TableState loading={loading.bookings} error={errors.bookings} retry={() => retrySection("bookings")}>
        <div className="admin-table-scroll">
          <table className="admin-data-table">
            <thead><tr><th>Booking code</th><th>User</th><th>Event</th><th>Seats</th><th>Amount</th><th>Status</th><th>Booked</th><th>Action</th></tr></thead>
            <tbody>{bookingsData.bookings.length ? bookingsData.bookings.map((booking) => (
              <tr key={booking._id}>
                <td className="admin-code">{booking.bookingCode}</td><td>{booking.user?.name || "Removed user"}</td>
                <td>{booking.event?.title || "Removed event"}</td><td>{booking.seats.join(", ")}</td><td>{formatMoney(booking.totalAmount)}</td>
                <td><span className={`admin-badge status-${booking.status}`}>{booking.status}</span></td><td>{formatDateTime(booking.createdAt)}</td>
                <td>{booking.status === "confirmed" ? <button type="button" className="admin-icon-button danger" onClick={() => cancelBooking(booking)}>Cancel</button> : "—"}</td>
              </tr>
            )) : <EmptyRow columns={8} message="No bookings match these filters." />}</tbody>
          </table>
        </div>
        <Pager data={bookingsData} onPage={setBookingPage} />
      </TableState>
    </section>
  );

  const renderAnalytics = () => {
    const daily = analytics?.daily || [];
    const categoriesData = analytics?.byCategory || [];
    const topEvents = analytics?.topEvents || [];
    const weeklyUsers = analytics?.newUsersPerWeek || [];
    const tooltipStyle = { background: "#14141C", border: "1px solid rgba(255,255,255,.12)", borderRadius: 10, color: "#F5F5F7" };
    return (
      <div className="admin-chart-grid">
        <section className="admin-panel admin-chart-panel chart-wide"><div className="admin-section-heading"><div><span className="admin-eyebrow">LAST 30 DAYS</span><h2>Revenue and bookings</h2></div></div>
          <div className="admin-chart"><ResponsiveContainer width="100%" height={280}><AreaChart data={daily}>
            <defs><linearGradient id="adminRevenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#FF2E4D" stopOpacity={0.45} /><stop offset="95%" stopColor="#FF2E4D" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} /><XAxis dataKey="date" tickFormatter={(value) => value.slice(5)} tick={{ fill: "#9A9AAE", fontSize: 11 }} />
            <YAxis yAxisId="money" tickFormatter={(value) => `₹${value}`} tick={{ fill: "#9A9AAE", fontSize: 11 }} /><YAxis yAxisId="bookings" orientation="right" tick={{ fill: "#9A9AAE", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} formatter={(value, name) => [name === "Revenue" ? formatMoney(value) : value, name]} />
            <Area yAxisId="money" type="monotone" dataKey="revenue" name="Revenue" stroke="#FF2E4D" fill="url(#adminRevenueFill)" />
            <Line yAxisId="bookings" type="monotone" dataKey="bookings" name="Bookings" stroke="#FFB020" strokeWidth={2} dot={false} />
          </AreaChart></ResponsiveContainer></div>
        </section>
        <section className="admin-panel admin-chart-panel"><div className="admin-section-heading"><div><span className="admin-eyebrow">CONFIRMED TICKETS</span><h2>Bookings by category</h2></div></div>
          {categoriesData.length ? <div className="admin-chart"><ResponsiveContainer width="100%" height={270}><BarChart data={categoriesData} margin={{ left: -18 }}>
            <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} /><XAxis dataKey="_id" tick={{ fill: "#9A9AAE", fontSize: 10 }} /><YAxis tick={{ fill: "#9A9AAE", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} /><Bar dataKey="bookings" name="Bookings" radius={[6, 6, 0, 0]}>{categoriesData.map((item, index) => <Cell key={item._id} fill={chartColors[index % chartColors.length]} />)}</Bar>
          </BarChart></ResponsiveContainer></div> : <p className="admin-chart-empty">Category bookings will appear when tickets are sold.</p>}
        </section>
        <section className="admin-panel admin-chart-panel"><div className="admin-section-heading"><div><span className="admin-eyebrow">REVENUE MIX</span><h2>Revenue by category</h2></div></div>
          {categoriesData.length ? <div className="admin-chart admin-donut-chart"><ResponsiveContainer width="100%" height={270}><PieChart>
            <Pie data={categoriesData} dataKey="revenue" nameKey="_id" innerRadius={62} outerRadius={96} paddingAngle={3}>
              {categoriesData.map((item, index) => <Cell key={item._id} fill={chartColors[index % chartColors.length]} />)}
            </Pie><Tooltip contentStyle={tooltipStyle} formatter={(value) => formatMoney(value)} />
          </PieChart></ResponsiveContainer><div className="admin-chart-legend">{categoriesData.map((item, index) => <span key={item._id}><i style={{ background: chartColors[index % chartColors.length] }} />{item._id}</span>)}</div></div> : <p className="admin-chart-empty">Revenue share will appear after the first booking.</p>}
        </section>
        <section className="admin-panel admin-chart-panel"><div className="admin-section-heading"><div><span className="admin-eyebrow">MOST POPULAR</span><h2>Top 5 events</h2></div></div>
          {topEvents.length ? <div className="admin-chart"><ResponsiveContainer width="100%" height={270}><BarChart data={topEvents} layout="vertical" margin={{ left: 16, right: 12 }}>
            <CartesianGrid stroke="rgba(255,255,255,.08)" horizontal={false} /><XAxis type="number" tick={{ fill: "#9A9AAE", fontSize: 11 }} /><YAxis type="category" dataKey="title" width={115} tick={{ fill: "#D5D5DF", fontSize: 10 }} />
            <Tooltip contentStyle={tooltipStyle} /><Bar dataKey="ticketsSold" name="Tickets sold" fill="#FF2E4D" radius={[0, 6, 6, 0]} />
          </BarChart></ResponsiveContainer></div> : <p className="admin-chart-empty">Top events will appear after ticket sales.</p>}
        </section>
        <section className="admin-panel admin-chart-panel"><div className="admin-section-heading"><div><span className="admin-eyebrow">ACCOUNT GROWTH</span><h2>New users per week</h2></div></div>
          <div className="admin-chart"><ResponsiveContainer width="100%" height={270}><LineChart data={weeklyUsers}>
            <CartesianGrid stroke="rgba(255,255,255,.08)" vertical={false} /><XAxis dataKey="weekStart" tickFormatter={(value) => value.slice(5)} tick={{ fill: "#9A9AAE", fontSize: 11 }} /><YAxis tick={{ fill: "#9A9AAE", fontSize: 11 }} />
            <Tooltip contentStyle={tooltipStyle} /><Line type="monotone" dataKey="users" name="New users" stroke="#FFB020" strokeWidth={3} dot={{ fill: "#FFB020", r: 3 }} />
          </LineChart></ResponsiveContainer></div>
        </section>
      </div>
    );
  };

  const renderActivity = () => (
    <section className="admin-panel">
      <div className="admin-section-heading"><div><span className="admin-eyebrow">ACCOUNTABILITY</span><h2>Activity log</h2></div></div>
      <TableState loading={loading.activity} error={errors.activity} retry={() => retrySection("activity")}>
        {auditData.logs.length ? <div className="admin-activity-list">{auditData.logs.map((log) => (
          <article className="admin-activity-item" key={log._id}>
            <span className="admin-activity-dot" aria-hidden="true" />
            <div><strong>{log.action.replace(/_/g, " ")}</strong><p>{log.admin?.name || "Unknown admin"} · {log.targetType} · {log.details?.title || log.details?.email || log.details?.bookingCode || log.targetId}</p><small>{formatDateTime(log.createdAt)}</small></div>
          </article>
        ))}</div> : <div className="admin-empty-state">No administrator actions have been recorded yet.</div>}
        <Pager data={auditData} onPage={setAuditPage} />
      </TableState>
    </section>
  );

  const currentTab = tabs.find((tab) => tab.id === activeTab);
  const currentError = errors[activeTab];
  const currentLoading = loading[activeTab];

  return (
    <section className="page-shell admin-page" aria-label="Administrator dashboard">
      <div className="admin-layout">
        <aside className="admin-sidebar" aria-label="Admin sections">
          <span className="admin-eyebrow">CONTROL ROOM</span>
          <nav>{tabs.map((tab) => <button type="button" key={tab.id} className={activeTab === tab.id ? "is-active" : ""} aria-current={activeTab === tab.id ? "page" : undefined} onClick={() => setActiveTab(tab.id)}><span aria-hidden="true">{tab.icon}</span>{tab.label}</button>)}</nav>
          <div className="admin-sidebar-note"><span>●</span> Admin access active</div>
        </aside>
        <div className="admin-content">
          <header className="admin-topbar">
            <div><span className="admin-eyebrow">{brand.BRAND_NAME.toUpperCase()} ADMIN</span><h1>{currentTab?.label || "Overview"}</h1></div>
            <div className="admin-account"><span className="admin-initials">{initials(user?.name)}</span><span>{user?.name || "Administrator"}</span><button type="button" className="admin-button admin-button-muted" onClick={signOut}>Log out</button></div>
          </header>
          {activeTab === "overview" && <TableState loading={currentLoading} error={currentError} retry={() => retrySection("overview")}>{renderOverview()}</TableState>}
          {activeTab === "users" && renderUsers()}
          {activeTab === "events" && renderEvents()}
          {activeTab === "bookings" && renderBookings()}
          {activeTab === "analytics" && <TableState loading={currentLoading} error={currentError} retry={() => retrySection("analytics")}>{renderAnalytics()}</TableState>}
          {activeTab === "activity" && renderActivity()}
        </div>
      </div>

      {userDetails && <div className="admin-overlay" role="presentation" onClick={() => setUserDetails(null)}>
        <aside className="admin-drawer" role="dialog" aria-modal="true" aria-labelledby="admin-user-detail-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="admin-close" aria-label="Close user details" onClick={() => setUserDetails(null)}>×</button>
          <span className="admin-eyebrow">USER PROFILE</span><h2 id="admin-user-detail-title">{userDetails.user?.name}</h2>
          <p className="admin-muted">{userDetails.user?.email}</p>
          {userDetailsLoading ? <div className="admin-skeleton-list"><span className="admin-skeleton" /><span className="admin-skeleton" /></div> : userDetailsError
            ? <div className="admin-empty-state" role="alert">{userDetailsError}<button type="button" className="admin-button admin-button-muted" onClick={() => openUserDetails(userDetails.user)}>Retry</button></div>
            : <>
              <div className="admin-detail-stats"><span><strong>{userDetails.bookingSummary?.total || 0}</strong> bookings</span><span><strong>{userDetails.bookingSummary?.tickets || 0}</strong> tickets</span><span><strong>{formatMoney(userDetails.bookingSummary?.spent)}</strong> spent</span></div>
              <h3>Recent bookings</h3>
              {userDetails.bookings?.length ? <div className="admin-drawer-bookings">{userDetails.bookings.map((booking) => <article key={booking._id}><strong>{booking.event?.title || "Removed event"}</strong><span>{booking.bookingCode} · {booking.seats.join(", ")}</span><span>{formatDate(booking.createdAt)} · {booking.status}</span></article>)}</div> : <p className="admin-muted">This user has no bookings yet.</p>}
            </>}
        </aside>
      </div>}

      {confirmAction && <div className="admin-overlay" role="presentation" onClick={() => !confirmBusy && setConfirmAction(null)}>
        <section className="admin-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title" onClick={(event) => event.stopPropagation()}>
          <span className="admin-eyebrow">PLEASE CONFIRM</span><h2 id="admin-confirm-title">{confirmAction.title}</h2><p>{confirmAction.body}</p>
          <div className="admin-modal-actions"><button type="button" className="admin-button admin-button-muted" disabled={confirmBusy} onClick={() => setConfirmAction(null)}>Keep it</button><button type="button" className="admin-button admin-button-danger" disabled={confirmBusy} onClick={confirm}>{confirmBusy ? "Working…" : confirmAction.confirmLabel}</button></div>
        </section>
      </div>}

      {editingEvent && <div className="admin-overlay" role="presentation" onClick={() => !eventSaveBusy && setEditingEvent(null)}>
        <section className="admin-edit-modal" role="dialog" aria-modal="true" aria-labelledby="admin-edit-title" onClick={(event) => event.stopPropagation()}>
          <button type="button" className="admin-close" aria-label="Close event editor" onClick={() => setEditingEvent(null)}>×</button>
          <span className="admin-eyebrow">EVENT MANAGER</span><h2 id="admin-edit-title">Edit {editingEvent.title}</h2>
          <form className="admin-event-form" onSubmit={saveEvent}>
            <label>Event name<input required maxLength={120} value={eventForm.title} onChange={(event) => setEventForm({ ...eventForm, title: event.target.value })} /></label>
            <label>Category<select value={eventForm.category} onChange={(event) => setEventForm({ ...eventForm, category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
            <label>Venue<input required value={eventForm.venue} onChange={(event) => setEventForm({ ...eventForm, venue: event.target.value })} /></label>
            <label>City<input required value={eventForm.city} onChange={(event) => setEventForm({ ...eventForm, city: event.target.value })} /></label>
            <label>Date & time<input type="datetime-local" required value={eventForm.date} onChange={(event) => setEventForm({ ...eventForm, date: event.target.value })} /></label>
            <label>Ticket price (₹)<input type="number" min="0" required value={eventForm.price} onChange={(event) => setEventForm({ ...eventForm, price: event.target.value })} /></label>
            <label className="admin-form-wide">Poster URL<input type="url" value={eventForm.posterUrl} onChange={(event) => setEventForm({ ...eventForm, posterUrl: event.target.value })} /></label>
            <label className="admin-form-wide">Description<textarea required rows="4" maxLength={1500} value={eventForm.description} onChange={(event) => setEventForm({ ...eventForm, description: event.target.value })} /></label>
            <div className="admin-modal-actions admin-form-wide"><button type="button" className="admin-button admin-button-muted" disabled={eventSaveBusy} onClick={() => setEditingEvent(null)}>Close</button><button type="submit" className="admin-button admin-button-primary" disabled={eventSaveBusy}>{eventSaveBusy ? "Saving…" : "Save changes"}</button></div>
          </form>
        </section>
      </div>}
    </section>
  );
};

export default AdminDashboard;
