import { useState } from "react";
import { Link } from "react-router-dom";
import brand from "../config/brand.json";

const placeholderImage = "/images/artists/artist-placeholder.svg";

const ArtistCard = ({ artist }) => {
  const [imageSrc, setImageSrc] = useState(artist.image);

  const handleImageError = () => {
    if (imageSrc !== placeholderImage) setImageSrc(placeholderImage);
  };

  return (
    <article className="artist-card">
      <Link
        className="artist-card-link"
        to={`/events?search=${encodeURIComponent(artist.name)}`}
        aria-label={`Find events featuring ${artist.name}`}
      >
        <div className="artist-card-media">
          <img
            src={imageSrc}
            alt={artist.name}
            loading="lazy"
            decoding="async"
            width="600"
            height="750"
            onError={handleImageError}
          />
          <span className="artist-card-gradient" aria-hidden="true" />
          <div className="artist-card-copy">
            <span className="artist-card-type">{artist.type}</span>
            <h3>{artist.name}</h3>
            <p>{artist.genre} · {artist.city}</p>
            <span className="artist-card-price">
              From ₹{artist.startingPrice.toLocaleString("en-IN")}
            </span>
            <span className="artist-card-cta">{brand.MAIN_CTA} <span aria-hidden="true">→</span></span>
          </div>
        </div>
      </Link>
    </article>
  );
};

export default ArtistCard;
