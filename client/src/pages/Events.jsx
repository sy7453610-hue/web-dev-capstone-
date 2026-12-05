import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../services/api";
import { getApiErrorDetails } from "../services/api";
import EventCard from "../components/EventCard";
import { SkeletonCard } from "../components/Loader";
import brand from "../config/brand.json";

const categories = ["", "Movie", "Concert", "Comedy", "Workshop", "Sports", "Other"];

const getDateRange = (value) => {
  if (!value) return {};
  const [year, month, day] = value.split("-").map(Number);
  const start = new Date(year, month - 1, day);
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) return {};
  const end = new Date(year, month - 1, day + 1);
  return { dateStart: start.toISOString(), dateEnd: end.toISOString() };
};

const Events = () => {
  const [params, setParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const search = params.get("search") || "";
  const category = params.get("category") || "";
  const city = params.get("city") || "";
  const date = params.get("date") || "";
  const sort = params.get("sort") || "date";
  const page = Number(params.get("page") || 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api.get("/events", { params: { search, category, city, sort, page, limit: 12, ...getDateRange(date) } })
      .then(({ data }) => {
        if (active) {
          setEvents(data.events || []);
          setMeta({ page: data.page, pages: data.pages, total: data.total });
        }
      })
      .catch((requestError) => {
        if (active) setError(getApiErrorDetails(requestError, "We couldn't load events just now.").message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [search, category, city, date, sort, page]);

  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setParams(next);
  };

  return (
    <section className="page-shell page-section">
      <div className="page-title">
        <span className="eyebrow">A LITTLE SOMETHING FOR EVERYONE</span>
        <h1>Find your next <span>favourite thing.</span></h1>
        <p>Good shows, good people, very good plans.</p>
      </div>
      <div className="filters-panel">
        <label className="filter-field filter-search"><span aria-hidden="true">⌕</span><input aria-label={brand.SEARCH_PLACEHOLDER} placeholder={brand.SEARCH_PLACEHOLDER} value={search} onChange={(event) => update("search", event.target.value)} /></label>
        <label className="filter-field"><span>Category</span><select value={category} onChange={(event) => update("category", event.target.value)}>{categories.map((item) => <option key={item} value={item}>{item || "All categories"}</option>)}</select></label>
        <label className="filter-field"><span>City</span><input placeholder="Any city" value={city} onChange={(event) => update("city", event.target.value)} /></label>
        <label className="filter-field"><span>Date</span><input type="date" value={date} onChange={(event) => update("date", event.target.value)} /></label>
        <label className="filter-field"><span>Sort by</span><select value={sort} onChange={(event) => update("sort", event.target.value)}><option value="date">Soonest</option><option value="newest">Just added</option><option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option></select></label>
      </div>
      <div className="results-caption"><span>{meta.total} lovely {meta.total === 1 ? "event" : "events"}</span><span>Page {meta.page} of {Math.max(meta.pages, 1)}</span></div>
      {error && <div className="inline-error" role="alert">{error}</div>}
      {loading ? (
        <div className="event-grid">{Array.from({ length: 8 }, (_, index) => <SkeletonCard key={index} />)}</div>
      ) : events.length ? (
        <div className="event-grid">{events.map((event) => <EventCard key={event._id} event={event} />)}</div>
      ) : !error ? (
        <div className="empty-state"><span className="empty-state-mark">V</span><h2>{brand.EMPTY_SHOWS_TITLE}</h2><p>{brand.EMPTY_SHOWS_SUBTEXT}</p><button className="button button-soft" onClick={() => setParams({})}>Clear filters</button></div>
      ) : null}
      {meta.pages > 1 && <div className="pagination">
        <button className="button button-soft" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>← Newer</button>
        <span>{page} / {meta.pages}</span>
        <button className="button button-soft" disabled={page >= meta.pages} onClick={() => update("page", String(page + 1))}>More fun →</button>
      </div>}
    </section>
  );
};

export default Events;
