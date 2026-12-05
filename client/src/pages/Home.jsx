import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import api, { getApiErrorDetails } from "../services/api";
import EventArtwork from "../components/EventArtwork";
import EventCard from "../components/EventCard";
import ArtistsSection from "../components/ArtistsSection";
import { SkeletonCard } from "../components/Loader";
import getImageUrl from "../utils/getImageUrl";
import brand from "../config/brand.json";

const HERO_VIDEO_SRC = "/videos/hero.mp4";
const HERO_POSTER_SRC = "/images/hero-poster.jpg";

const categories = [
  { name: "Movies", filter: "Movie", image: "/images/events/movie-1.jpg" },
  { name: "Concerts", filter: "Concert", image: "/images/events/concert-1.jpg" },
  { name: "Comedy", filter: "Comedy", image: "/images/events/comedy-1.jpg" },
  { name: "Workshops", filter: "Workshop", image: "/images/events/workshop-1.jpg" },
  { name: "Sports", filter: "Sports", image: "/images/events/sports-1.jpg" },
];

const featuredCategoryOrder = ["Concert", "Comedy", "Movie", "Workshop", "Sports"];
const cities = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Jaipur", "Kolkata"];

const dateParts = (value) => {
  const date = new Date(value);
  return {
    day: date.toLocaleDateString("en-IN", { day: "2-digit" }),
    month: date.toLocaleDateString("en-IN", { month: "short" }).toUpperCase(),
  };
};

const Home = () => {
  const [events, setEvents] = useState([]);
  const [trendingEvents, setTrendingEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trendingLoading, setTrendingLoading] = useState(true);
  const [trendingError, setTrendingError] = useState(false);
  const [eventsError, setEventsError] = useState(false);
  const [eventErrorMessage, setEventErrorMessage] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [trendingRetryKey, setTrendingRetryKey] = useState(0);
  const [carouselEdges, setCarouselEdges] = useState({ left: false, right: false });
  const [activeIndex, setActiveIndex] = useState(0);
  const [progressCycle, setProgressCycle] = useState(0);
  const [isHeroHovered, setIsHeroHovered] = useState(false);
  const [isHeroFocused, setIsHeroFocused] = useState(false);
  const [isDocumentVisible, setIsDocumentVisible] = useState(() => document.visibilityState === "visible");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState("");
  const [reduceMotion, setReduceMotion] = useState(() =>
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches || false
  );
  const carouselRef = useRef(null);
  const heroRef = useRef(null);
  const videoRef = useRef(null);
  const touchStartX = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const navigate = useNavigate();

  const loadEvents = useCallback(() => {
    setLoading(true);
    setEventsError(false);
    setEventErrorMessage("");
    api.get("/events", { params: { limit: 12, sort: "featured" } })
      .then(({ data }) => {
        setEvents(data.events || []);
        setActiveIndex(0);
      })
      .catch((error) => {
        console.error("Could not load upcoming events:", error.message);
        setEventsError(true);
        setEventErrorMessage(getApiErrorDetails(error, "We couldn't load events just now.").message);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const updateVisibility = () => setIsDocumentVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", updateVisibility);
    updateVisibility();
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents, retryKey]);

  useEffect(() => {
    let active = true;
    setTrendingLoading(true);
    setTrendingError(false);
    api.get("/events", { params: { sort: "trending", limit: 10 } })
      .then(({ data }) => {
        if (active) setTrendingEvents(Array.isArray(data.events) ? data.events : []);
      })
      .catch((error) => {
        console.error("Could not load trending events:", error.message);
        if (active) {
          setTrendingEvents([]);
          setTrendingError(true);
        }
      })
      .finally(() => {
        if (active) setTrendingLoading(false);
      });

    return () => { active = false; };
  }, [trendingRetryKey]);

  useEffect(() => {
    const track = carouselRef.current;
    if (!track) return undefined;

    const updateEdges = () => {
      setCarouselEdges({
        left: track.scrollLeft > 8,
        right: track.scrollLeft + track.clientWidth < track.scrollWidth - 1,
      });
    };

    track.addEventListener("scroll", updateEdges, { passive: true });
    window.addEventListener("resize", updateEdges);
    const resizeObserver = window.ResizeObserver ? new ResizeObserver(updateEdges) : null;
    resizeObserver?.observe(track);
    updateEdges();

    return () => {
      track.removeEventListener("scroll", updateEdges);
      window.removeEventListener("resize", updateEdges);
      resizeObserver?.disconnect();
    };
  }, [trendingEvents.length, trendingLoading]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(preference.matches);
    updatePreference();
    preference.addEventListener?.("change", updatePreference);
    return () => preference.removeEventListener?.("change", updatePreference);
  }, []);

  useEffect(() => {
    const hero = heroRef.current;
    const video = videoRef.current;
    if (!hero || !video || !window.IntersectionObserver) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        video.pause();
        return;
      }

      video.play().catch((error) => {
        if (error.name === "AbortError") return;
        console.warn("Could not play the hero video:", error.message);
        setVideoFailed(true);
      });
    }, { threshold: 0.1 });

    observer.observe(hero);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [reduceMotion, videoFailed]);

  const featuredEvents = useMemo(() => {
    const sortedEvents = [...events].sort((a, b) =>
      Number(Boolean(b.featured)) - Number(Boolean(a.featured))
      || new Date(a.date) - new Date(b.date)
    );
    const categoryPicks = featuredCategoryOrder
      .map((eventCategory) => sortedEvents.find((event) => event.category === eventCategory))
      .filter(Boolean);
    const selectedIds = new Set(categoryPicks.map((event) => event._id));
    return [...categoryPicks, ...sortedEvents.filter((event) => !selectedIds.has(event._id))]
      .slice(0, 5)
      .sort((a, b) =>
        Number(Boolean(b.featured)) - Number(Boolean(a.featured))
        || new Date(a.date) - new Date(b.date)
      );
  }, [events]);
  const activeEvent = featuredEvents[activeIndex];
  const availableSeats = Number(activeEvent?.availableSeats);
  const totalSeats = Number(activeEvent?.totalSeats);
  const isFillingFast = Number.isFinite(availableSeats)
    && Number.isFinite(totalSeats)
    && totalSeats > 0
    && availableSeats / totalSeats < 0.2;
  const autoAdvancePaused = reduceMotion || isHeroHovered || isHeroFocused || !isDocumentVisible;
  const weekendEvents = useMemo(() => {
    const saturday = new Date();
    saturday.setDate(saturday.getDate() + ((6 - saturday.getDay() + 7) % 7));
    saturday.setHours(0, 0, 0, 0);
    const sunday = new Date(saturday);
    sunday.setDate(sunday.getDate() + 1);
    sunday.setHours(23, 59, 59, 999);
    return [...events].filter((event) => {
      const eventDate = new Date(event.date);
      return eventDate >= saturday && eventDate <= sunday;
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [events]);
  const upcomingEvents = useMemo(
    () => [...events].sort((a, b) => new Date(a.date) - new Date(b.date)),
    [events]
  );

  useEffect(() => {
    if (autoAdvancePaused || featuredEvents.length < 2) return undefined;
    setProgressCycle((cycle) => cycle + 1);
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % featuredEvents.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [activeIndex, autoAdvancePaused, featuredEvents.length]);

  useEffect(() => {
    if (featuredEvents.length < 2) return undefined;
    const nextEvent = featuredEvents[(activeIndex + 1) % featuredEvents.length];
    const imageUrl = getImageUrl(nextEvent?.posterUrl, nextEvent?.category);
    if (!imageUrl) return undefined;
    const image = new Image();
    image.src = imageUrl;
    return () => {
      image.onload = null;
      image.onerror = null;
    };
  }, [activeIndex, featuredEvents]);

  const goToSlide = useCallback((index) => {
    if (!featuredEvents.length) return;
    setActiveIndex((index + featuredEvents.length) % featuredEvents.length);
  }, [featuredEvents.length]);

  const handleHeroKeyDown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.("input, textarea, select, [contenteditable='true']")) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goToSlide(activeIndex + 1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      goToSlide(activeIndex - 1);
    }
  };

  const handleCardTouchStart = (event) => {
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
  };

  const handleCardTouchEnd = (event) => {
    const touchEndX = event.changedTouches[0]?.clientX;
    if (touchStartX.current === null || typeof touchEndX !== "number") return;
    const swipeDistance = touchEndX - touchStartX.current;
    if (Math.abs(swipeDistance) >= 45) goToSlide(activeIndex + (swipeDistance < 0 ? 1 : -1));
    touchStartX.current = null;
  };

  const search = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("search", query.trim());
    if (city) params.set("city", city);
    if (date) params.set("date", date);
    if (category) params.set("category", category);
    const searchString = params.toString();
    navigate(searchString ? `/events?${searchString}` : "/events");
  };

  const scrollCarousel = (direction) => {
    const track = carouselRef.current;
    if (!track) return;
    const firstItem = track.querySelector(".ranked-card");
    const itemWidth = firstItem?.getBoundingClientRect().width || track.clientWidth * 0.82;
    const gap = parseFloat(window.getComputedStyle(track).columnGap) || 0;
    track.scrollBy({
      left: direction * (itemWidth + gap),
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const revealProps = {
    initial: reduceMotion ? false : { opacity: 0, y: 18 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.12 },
    transition: { duration: reduceMotion ? 0 : 0.45 },
  };
  const renderLoading = loading;

  return (
    <>
      <section
        className={`cinematic-hero${autoAdvancePaused ? " is-paused" : ""}`}
        aria-label="Featured events"
        aria-roledescription="carousel"
        tabIndex={0}
        ref={heroRef}
        onKeyDown={handleHeroKeyDown}
        onMouseEnter={() => setIsHeroHovered(true)}
        onMouseLeave={() => setIsHeroHovered(false)}
        onFocusCapture={() => setIsHeroFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsHeroFocused(false);
        }}
      >
        <div className="cinematic-backdrop">
          {!reduceMotion && !videoFailed ? (
            <video
              ref={videoRef}
              className="cinematic-video"
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              poster={HERO_POSTER_SRC}
              aria-hidden="true"
              onError={() => setVideoFailed(true)}
            >
              <source src={HERO_VIDEO_SRC} type="video/mp4" />
            </video>
          ) : !posterFailed ? (
            <img
              className="cinematic-poster"
              src={HERO_POSTER_SRC}
              alt=""
              width="1280"
              height="720"
              fetchPriority="high"
              onError={() => setPosterFailed(true)}
            />
          ) : null}
          <div className="cinematic-scrim" />
        </div>
        <div className="page-shell cinematic-content">
          <div className="cinematic-copy">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                className="cinematic-slide-copy"
                key={activeEvent?._id || "hero-copy-fallback"}
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: reduceMotion ? 0 : 0.5 }}
                aria-live="polite"
                aria-atomic="true"
              >
                <span className="eyebrow">{activeEvent ? `${activeEvent.category} · FEATURED` : "LIVE. LOUD. UNFORGETTABLE."}</span>
                <div className="cinematic-title-slot">
                  <h1>{activeEvent?.title || brand.HERO_HEADLINE}</h1>
                </div>
                <p className="cinematic-subtitle">{brand.HERO_SUBTEXT}</p>
                <div className="cinematic-event-meta">
                  {activeEvent ? (
                    <>
                      <span>{new Date(activeEvent.date).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</span>
                      <span>{activeEvent.venue} · {activeEvent.city}</span>
                    </>
                  ) : <span>{brand.BRAND_TAGLINE}</span>}
                  {activeEvent && Number.isFinite(availableSeats) && (
                    <span className={`hero-live-badge${isFillingFast ? " is-low" : ""}`}>
                      <span className="hero-live-dot" aria-hidden="true" />
                      {isFillingFast ? `Only ${availableSeats} seats left` : `${availableSeats} seats left`}
                    </span>
                  )}
                </div>
                {activeEvent && (
                  <div className="cinematic-ticket-price">
                    <span>Tickets from</span>
                    <strong>₹{Number(activeEvent.price || 0).toLocaleString("en-IN")}</strong>
                  </div>
                )}
                <div className="cinematic-actions">
                  <Link className="button" to={activeEvent ? `/events/${activeEvent._id}` : "/events"}>
                    {brand.MAIN_CTA} <span aria-hidden="true">→</span>
                  </Link>
                  <Link className="button button-ghost" to={activeEvent ? `/events/${activeEvent._id}` : "/events"}>
                    Event details <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
            <div className="hero-stats" aria-label={`${brand.BRAND_NAME} highlights`}>
              <div><strong>2,400+</strong><span>tickets booked</span></div>
              <i />
              <div><strong>50+</strong><span>events</span></div>
              <i />
              <div><strong>12</strong><span>cities</span></div>
            </div>
            <div
              className={`hero-slide-controls${autoAdvancePaused ? " is-paused" : ""}`}
              role="group"
              aria-label="Featured event slides"
            >
              {featuredEvents.map((event, index) => (
                <button
                  type="button"
                  key={event._id}
                  className={index === activeIndex ? "active" : ""}
                  aria-label={`Show featured event ${index + 1}: ${event.title}`}
                  aria-current={index === activeIndex ? "true" : undefined}
                  onClick={() => goToSlide(index)}
                >
                  {featuredEvents.length > 1 && index === activeIndex && (
                    <span className="hero-dot-progress" key={`progress-${activeIndex}-${progressCycle}`} aria-hidden="true" />
                  )}
                </button>
              ))}
              {loading && <span className="hero-loading-note" role="status">Finding your next show…</span>}
              {eventsError && <span className="hero-loading-note" role="status">{eventErrorMessage}</span>}
              {eventsError && <button className="hero-retry" type="button" onClick={() => setRetryKey((key) => key + 1)}>Retry</button>}
            </div>
          </div>
          <article
            className="hero-feature-card"
            onTouchStart={handleCardTouchStart}
            onTouchEnd={handleCardTouchEnd}
            onTouchCancel={() => { touchStartX.current = null; }}
          >
            <div className="hero-feature-media">
              {featuredEvents.length ? (
                <div className="hero-feature-slides">
                  {featuredEvents.map((event, index) => (
                    <div
                      className={`hero-feature-slide${index === activeIndex ? " active" : ""}`}
                      key={event._id}
                      aria-hidden={index !== activeIndex}
                    >
                      <EventArtwork
                        event={event}
                        className="hero-feature-artwork"
                        alt={index === activeIndex ? `${event.title} event poster` : ""}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="hero-feature-placeholder">
                  <span aria-hidden="true">🎟</span>
                  <strong>Your next event appears here</strong>
                </div>
              )}
              <div className="hero-feature-scrim" />
              {activeEvent ? (
                <>
                  <div className="hero-feature-badges" aria-live="polite">
                    <span className="hero-feature-label">UP NEXT</span>
                    <span className="hero-feature-category">{activeEvent.category}</span>
                    {Number.isFinite(availableSeats) && (
                      <span className={`hero-live-badge${isFillingFast ? " is-low" : ""}`}>
                        <span className="hero-live-dot" aria-hidden="true" />
                        {isFillingFast ? `Only ${availableSeats} seats left` : `${availableSeats} seats left`}
                      </span>
                    )}
                  </div>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      className="hero-feature-details"
                      key={activeEvent._id}
                      initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -8 }}
                      transition={{ duration: reduceMotion ? 0 : 0.45 }}
                    >
                      <span className="eyebrow">FEATURED EVENT</span>
                      <h2>{activeEvent.title}</h2>
                      <div className="hero-feature-meta">
                        <span>{new Date(activeEvent.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span>
                        <span>{activeEvent.venue} · {activeEvent.city}</span>
                      </div>
                      <div className="hero-feature-booking">
                        <div className="hero-feature-price">
                          <span>Tickets from</span>
                          <strong>₹{Number(activeEvent.price || 0).toLocaleString("en-IN")}</strong>
                        </div>
                        <Link className="button button-small" to={`/events/${activeEvent._id}`}>{brand.MAIN_CTA} <span aria-hidden="true">→</span></Link>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                  {featuredEvents.length > 1 && (
                    <div className="hero-feature-nav">
                      <button type="button" aria-label="Previous featured event" onClick={() => goToSlide(activeIndex - 1)}>←</button>
                      <button type="button" aria-label="Next featured event" onClick={() => goToSlide(activeIndex + 1)}>→</button>
                    </div>
                  )}
                </>
              ) : (
                <div className="hero-feature-placeholder-action">
                  <Link className="button button-small" to="/events">Browse events <span aria-hidden="true">→</span></Link>
                </div>
              )}
            </div>
          </article>
        </div>
        <div className="hero-scroll-cue" aria-hidden="true">SCROLL TO EXPLORE <span>↓</span></div>
      </section>

      <div className="page-shell hero-search-overlap">
        <form className="cinematic-search" onSubmit={search}>
          <label className="cinematic-search-field search-query-field">
            <span>Event / Artist</span>
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={brand.SEARCH_PLACEHOLDER} aria-label={brand.SEARCH_PLACEHOLDER} />
          </label>
          <label className="cinematic-search-field">
            <span>City</span>
            <select value={city} onChange={(event) => setCity(event.target.value)} aria-label="Choose a city">
              <option value="">All cities</option>
              {cities.map((item) => <option key={item}>{item}</option>)}
            </select>
          </label>
          <label className="cinematic-search-field">
            <span>Date</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label="Choose a date" />
          </label>
          <label className="cinematic-search-field">
            <span>Category</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Choose a category">
              <option value="">All experiences</option>
              {categories.map((item) => <option key={item.filter} value={item.filter}>{item.name}</option>)}
            </select>
          </label>
          <button className="button" type="submit">Search <span aria-hidden="true">⌕</span></button>
        </form>
      </div>

      <ArtistsSection />

      <motion.section className="page-shell section-block happening-section" {...revealProps}>
        <div className="section-heading">
          <div><span className="eyebrow">PICK YOUR NEXT NIGHT OUT</span><h2>What's happening</h2></div>
          <Link className="text-button" to="/events">All events <span aria-hidden="true">↗</span></Link>
        </div>
        {renderLoading ? (
          <div className="happening-grid">{Array.from({ length: 4 }, (_, index) => <div className="happening-skeleton skeleton" key={index} />)}</div>
        ) : events.length ? (
          <div className="happening-grid">
            {events.slice(0, 4).map((event, index) => (
              <Link className={`happening-card happening-card-${index + 1}`} to={`/events/${event._id}`} key={event._id}>
                <EventArtwork event={event} className="happening-image" />
                <span className="happening-shade" />
                <span className="happening-category">{event.category}</span>
                <span className="happening-title">{event.title}</span>
                <span className="happening-arrow" aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        ) : <p className="compact-feed-note">New experiences are on the way. <Link to="/events">Browse events</Link></p>}
      </motion.section>

      <motion.section className="page-shell section-block trending-section" {...revealProps}>
        <div className="section-heading">
          <div><span className="eyebrow">THE CROWD HAS GOOD TASTE</span><h2>Top 10 events on {brand.BRAND_NAME} today</h2></div>
          <div className="carousel-controls">
            <button type="button" aria-label="Scroll trending events left" hidden={!carouselEdges.left} onClick={() => scrollCarousel(-1)}>←</button>
            <button type="button" aria-label="Scroll trending events right" hidden={!carouselEdges.right} onClick={() => scrollCarousel(1)}>→</button>
            <Link className="text-button" to="/events">See all <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
        {trendingLoading ? (
          <div className="carousel-track">{Array.from({ length: 4 }, (_, index) => <SkeletonCard key={index} />)}</div>
        ) : trendingEvents.length ? (
          <div className="carousel-track ranked-track" ref={carouselRef}>
            {trendingEvents.slice(0, 10).map((event, index) => (
              <EventCard event={event} rank={index + 1} key={event._id} />
            ))}
          </div>
        ) : trendingError ? (
          <p className="compact-feed-note trending-error-note">
            {brand.ERROR_STATE}
            <button type="button" className="trending-retry" onClick={() => setTrendingRetryKey((key) => key + 1)}>Retry</button>
          </p>
        ) : <p className="compact-feed-note">{brand.EMPTY_SHOWS_TITLE} {brand.EMPTY_SHOWS_SUBTEXT} <Link to="/events">Explore the line-up</Link></p>}
      </motion.section>

      <motion.section className="page-shell section-block upcoming-section" {...revealProps}>
        <div className="section-heading">
          <div><span className="eyebrow">MAKE A PLAN</span><h2>Upcoming events</h2></div>
          <Link className="text-button" to="/events">Explore all <span aria-hidden="true">↗</span></Link>
        </div>
        {renderLoading ? (
          <div className="upcoming-list">{Array.from({ length: 4 }, (_, index) => <div className="upcoming-skeleton skeleton" key={index} />)}</div>
        ) : events.length ? (
          <div className="upcoming-list">
            {upcomingEvents.slice(0, 6).map((event) => {
              const { day, month } = dateParts(event.date);
              return (
                <article className="upcoming-row" key={event._id}>
                  <time className="upcoming-date" dateTime={new Date(event.date).toISOString()}><span>{month}</span><strong>{day}</strong></time>
                  <Link className="upcoming-thumb" to={`/events/${event._id}`}><EventArtwork event={event} /></Link>
                  <div className="upcoming-copy">
                    <span className="upcoming-category">{event.category}</span>
                    <Link to={`/events/${event._id}`}><h3>{event.title}</h3></Link>
                    <p>{event.venue} · {event.city}</p>
                  </div>
                  <strong className="upcoming-price">₹{Number(event.price || 0).toLocaleString("en-IN")}</strong>
                  <Link className="button button-small upcoming-book" to={`/events/${event._id}`}>Book</Link>
                </article>
              );
            })}
          </div>
        ) : <p className="compact-feed-note">{weekendEvents.length ? "More events are being added." : "The next big night is still being planned."}</p>}
      </motion.section>

      <motion.section className="page-shell section-block category-photo-section" {...revealProps}>
        <div className="section-heading">
          <div><span className="eyebrow">FIND YOUR SCENE</span><h2>Browse by category</h2></div>
        </div>
        <div className="category-photo-grid">
          {categories.map((item) => (
            <Link className="category-photo-tile" to={`/events?category=${item.filter}`} key={item.filter}>
              <img
                src={getImageUrl(item.image, item.filter)}
                alt=""
                loading="lazy"
                decoding="async"
                width="900"
                height="1200"
                onError={(error) => { error.currentTarget.hidden = true; }}
              />
              <span className="category-tile-overlay" />
              <strong>{item.name}</strong>
              <span className="category-tile-arrow" aria-hidden="true">↗</span>
            </Link>
          ))}
        </div>
      </motion.section>

      <motion.section className="page-shell section-block organizer-promo-section" {...revealProps}>
        <div className="organizer-promo">
          <img
            src={getImageUrl("/images/events/concert-1.jpg", "Concert")}
            alt=""
            loading="lazy"
            decoding="async"
            width="1800"
            height="900"
            onError={(error) => { error.currentTarget.hidden = true; }}
          />
          <div className="organizer-promo-overlay" />
          <div className="organizer-promo-copy">
            <span className="eyebrow">YOUR CROWD IS OUT THERE</span>
            <h2>Make your next event the one everyone's talking about.</h2>
            <p>Bring your audience together. We’ll take care of the tickets.</p>
            <Link className="button" to="/signup">Host your event <span aria-hidden="true">→</span></Link>
          </div>
        </div>
      </motion.section>
    </>
  );
};

export default Home;
