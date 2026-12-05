const Loader = ({ fullPage = false, label = "Finding the fun..." }) => (
  <div className={`loader-wrap${fullPage ? " loader-full" : ""}`} role="status" aria-label={label}>
    <span className="loader-mascot" aria-hidden="true">V</span>
    <span>{label}</span>
  </div>
);

export const SkeletonCard = () => (
  <div className="event-card skeleton-card" aria-hidden="true">
    <div className="skeleton skeleton-poster" />
    <div className="skeleton-line skeleton-title" />
    <div className="skeleton-line" />
  </div>
);

export default Loader;
