import { useEffect, useState } from "react";

const FALLBACKS = {
  Music: "/images/homepage/live-music.webp",
  Conference: "/images/homepage/technology-conference.webp",
  Sports: "/images/homepage/stadium-crowd.webp",
  Theatre: "/images/homepage/theatre-performance.webp",
  Arts: "/images/homepage/festival-crowd.webp",
  Technology: "/images/homepage/technology-conference.webp",
  Festival: "/images/homepage/festival-crowd.webp",
  Business: "/images/homepage/business-conference.webp",
  Entertainment: "/images/homepage/live-music.webp",
  Food: "/images/homepage/festival-crowd.webp",
  Community: "/images/homepage/concert-live.webp",
};

export default function EventImage({ event, className = "", loading = "lazy", aspectClassName = "" }) {
  const fallback = FALLBACKS[event?.category] || FALLBACKS.Community;
  const [source, setSource] = useState(event?.imageUrl || fallback);
  useEffect(() => setSource(event?.imageUrl || fallback), [event?.imageUrl, fallback]);

  return (
    <div className={`relative overflow-hidden bg-violet-100 ${aspectClassName} ${className}`}>
      <img
        alt={event?.imageAlt || `${event?.name || "Event"} - ${event?.category || "event"} image`}
        className="absolute inset-0 size-full object-cover"
        loading={loading}
        onError={() => {
          if (source !== fallback) setSource(fallback);
        }}
        src={source}
      />
    </div>
  );
}
