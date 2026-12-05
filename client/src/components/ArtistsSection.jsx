import { useState } from "react";
import { artists as defaultArtists } from "../data/artists";
import ArtistCard from "./ArtistCard";

const filters = [
  { label: "All", type: "All" },
  { label: "Singers", type: "Singer" },
  { label: "Comedians", type: "Comedian" },
];

const ArtistCardSkeleton = () => (
  <div className="artist-card-skeleton" aria-hidden="true">
    <div className="skeleton artist-card-skeleton-image" />
    <div className="skeleton-line artist-card-skeleton-line" />
    <div className="skeleton-line artist-card-skeleton-line short" />
  </div>
);

const ArtistsSection = ({ artists = defaultArtists, loading = false }) => {
  const [activeFilter, setActiveFilter] = useState("All");
  const filteredArtists = activeFilter === "All"
    ? artists
    : artists.filter((artist) => artist.type === activeFilter);

  return (
    <section className="page-shell section-block artists-section" aria-labelledby="featured-artists-heading">
      <div className="artists-section-heading">
        <div>
          <span className="eyebrow">THE PEOPLE BEHIND THE MOMENTS</span>
          <h2 id="featured-artists-heading">Featured Artists</h2>
        </div>
        <div className="artist-filters" role="group" aria-label="Filter featured artists">
          {filters.map(({ label, type }) => (
            <button
              className={`artist-filter${activeFilter === type ? " active" : ""}`}
              type="button"
              key={type}
              aria-pressed={activeFilter === type}
              onClick={() => setActiveFilter(type)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="artists-grid" aria-label="Loading featured artists" role="status">
          {Array.from({ length: 4 }, (_, index) => <ArtistCardSkeleton key={index} />)}
        </div>
      ) : filteredArtists.length ? (
        <div className="artists-grid" aria-live="polite">
          {filteredArtists.map((artist) => <ArtistCard artist={artist} key={artist.id} />)}
        </div>
      ) : (
        <div className="artists-empty-state" role="status">
          <h3>No artists to show</h3>
          <p>Try another filter to discover more performers.</p>
        </div>
      )}
    </section>
  );
};

export default ArtistsSection;
