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

export function getCategoryFallback(category) {
  return FALLBACKS[category] || "/images/homepage/concert-live.webp";
}

export function isValidImageUrl(value) {
  if (typeof value !== "string" || value.trim() === "") return false;
  const trimmed = value.trim();
  if (trimmed.startsWith("/images/")) return true;
  try {
    const url = new URL(trimmed);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function buildKeywords(event) {
  const title = String(event?.name || "").replace(/\b2026\b|\b2030\b/g, "").trim();
  const category = String(event?.category || "").trim();
  const description = String(event?.description || "")
    .replace(/fictional|demo event|eventbook|assessment|official|announcement/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [title, category, description].filter(Boolean).slice(0, 3).join(" ");
}

function scoreImage(title, event) {
  const haystack = title.toLowerCase();
  const words = [event.name, event.category, event.description]
    .join(" ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gi, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 4);
  return words.reduce((score, word) => score + (haystack.includes(word) ? 2 : 0), 0);
}

export async function findEventImage(event, options = {}) {
  const fallback = {
    imageUrl: getCategoryFallback(event?.category),
    imageAlt: `${event?.name || "Event"} - ${event?.category || "Event"} image`,
    imageSource: "local-category-fallback",
  };
  const search = buildKeywords(event);
  if (!search) return fallback;

  const params = new URLSearchParams({
    action: "query",
    generator: "search",
    gsrsearch: `${search} filetype:bitmap`,
    gsrnamespace: "6",
    gsrlimit: "10",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "1600",
    format: "json",
    origin: "*",
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs || 2500);
  try {
    const response = await (options.fetchImpl || fetch)(
      `https://commons.wikimedia.org/w/api.php?${params}`,
      { signal: controller.signal, headers: { "User-Agent": "EventBook/1.0" } }
    );
    if (!response.ok) return fallback;
    const data = await response.json();
    const pages = Object.values(data?.query?.pages || {});
    const candidates = pages
      .map((page) => {
        const info = page?.imageinfo?.[0];
        return {
          title: page.title || "",
          url: info?.thumburl || info?.url,
          descriptionUrl: info?.descriptionurl,
          metadata: info?.extmetadata,
        };
      })
      .filter((candidate) => isValidImageUrl(candidate.url))
      .filter((candidate) => !/\.svg(?:$|\?)/i.test(candidate.url))
      .sort((left, right) => scoreImage(right.title, event) - scoreImage(left.title, event));

    const candidate = candidates[0];
    if (!candidate) return fallback;
    return {
      imageUrl: candidate.url,
      imageAlt: `${event.name} - ${event.category}`,
      imageSource: candidate.descriptionUrl || "https://commons.wikimedia.org/",
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}
