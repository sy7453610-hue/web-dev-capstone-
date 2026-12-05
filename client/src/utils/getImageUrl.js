const categoryImages = {
  Movie: "/images/events/movie-1.jpg",
  Concert: "/images/events/concert-1.jpg",
  Comedy: "/images/events/comedy-1.jpg",
  Workshop: "/images/events/workshop-1.jpg",
  Sports: "/images/events/sports-1.jpg",
};

const getImageUrl = (url, category) => {
  if (typeof url === "string" && url.trim()) {
    return url.trim();
  }

  return categoryImages[category] || "";
};

export default getImageUrl;
