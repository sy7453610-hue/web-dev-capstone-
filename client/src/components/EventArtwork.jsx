import { useEffect, useState } from "react";
import getImageUrl from "../utils/getImageUrl";

const categoryVisuals = {
  Movie: ["FILM", "artwork-movie"],
  Concert: ["LIVE", "artwork-concert"],
  Comedy: ["COMEDY", "artwork-comedy"],
  Workshop: ["ART", "artwork-workshop"],
  Sports: ["SPORT", "artwork-sports"],
};

const EventArtwork = ({ event, className = "", fallbackClassName = "", alt }) => {
  const primarySrc = getImageUrl(event?.posterUrl, event?.category);
  const fallbackSrc = getImageUrl("", event?.category);
  const [src, setSrc] = useState(primarySrc);
  const [failed, setFailed] = useState(!primarySrc);
  const [label, tone] = categoryVisuals[event?.category] || ["EVENT", "artwork-default"];

  useEffect(() => {
    setSrc(primarySrc);
    setFailed(!primarySrc);
  }, [primarySrc]);

  const handleImageError = () => {
    if (src !== fallbackSrc && fallbackSrc) {
      setSrc(fallbackSrc);
      return;
    }

    setFailed(true);
  };

  if (failed) {
    return (
      <div className={`event-artwork-fallback ${tone} ${fallbackClassName} ${className}`} role="img" aria-label={`${event?.category || "Event"} artwork`}>
        <span aria-hidden="true">{label}</span>
      </div>
    );
  }

  return (
    <img
      className={className}
      src={src}
      alt={alt ?? `${event?.title || "Event"} artwork`}
      loading="lazy"
      decoding="async"
      width="900"
      height="1350"
      onError={handleImageError}
    />
  );
};

export default EventArtwork;
