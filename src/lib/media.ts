export const brand = { name: "CineVault", description: "Your personal movie and TV library." };

export type MediaType = "movie" | "tv";
export type Title = {
  id: number; type: MediaType; title: string; originalTitle: string; date: string;
  overview: string; poster: string | null; backdrop: string | null;
  score: number | null; genres: number[]; language: string; actors?: string[]; directors?: string[];
  countries?: string[]; keywords?: string[]; runtime?: number | null;
};
export type Episode = {
  number: number; season: number; name: string; overview: string; still: string | null;
  date: string | null; runtime: number | null;
};
export type Detail = Title & {
  runtime: number | null; tagline: string; status: string; episodeCount: number;
  seasons: { number: number; name: string; episodes: number }[];
  cast: { id: number; name: string; character: string; photo: string | null }[];
  director: string[]; companies: string[]; trailer: string | null;
  nextEpisode?: { date: string; season: number; number: number; name: string };
  lastEpisode?: { date: string; season: number; number: number; name: string };
  recommendations: Title[]; related: Title[];
};
export const genres: Record<number, string> = {
  28: "Action", 12: "Adventure", 16: "Animation", 35: "Comedy", 80: "Crime", 99: "Documentary",
  18: "Drama", 10751: "Family", 14: "Fantasy", 36: "History", 27: "Horror", 10402: "Music",
  9648: "Mystery", 10749: "Romance", 878: "Science Fiction", 10770: "TV Movie", 53: "Thriller",
  10752: "War", 37: "Western", 10759: "Action & Adventure", 10762: "Kids",
  10763: "News", 10764: "Reality", 10765: "Sci-Fi & Fantasy", 10766: "Soap", 10767: "Talk", 10768: "War & Politics",
};
export const mediaKey = (title: Pick<Title, "id" | "type">) => title.type + ":" + title.id;
export const mediaHref = (title: Pick<Title, "id" | "type">) => "/title/" + title.type + "/" + title.id;
export const yearOf = (date?: string | null) => date?.slice(0, 4) || "";
export const imageOf = (path: string | null, size: "w185" | "w342" | "w500" | "w780" | "w1280" | "original" = "w500") =>
  path && /^\/[A-Za-z\d]+\.(jpg|png|webp)$/.test(path) ? "https://image.tmdb.org/t/p/" + size + path : null;
export const isAnime = (title: Title) => title.genres.includes(16) &&
  (title.language === "ja" || !!title.countries?.includes("JP") || !!title.keywords?.includes("anime"));
export const mediaCategories = [
  { key: "movie", label: "Movies" },
  { key: "tv", label: "TV Series" },
  { key: "anime", label: "Anime" },
] as const;
export type MediaCategory = typeof mediaCategories[number]["key"];
export const parseCategory = (value: unknown): MediaCategory | "" => mediaCategories.find(item => item.key === value)?.key || "";
export const categoryOf = (title: Title, override?: boolean | null): MediaCategory => (override ?? isAnime(title)) ? "anime" : title.type;
export const categoryLabel = (category: MediaCategory) => category === "movie" ? "Movie" : category === "tv" ? "TV series" : "Anime";
export const today = () => new Date().toISOString().slice(0, 10);
export const isReleased = (episode: Episode, date = today()) => !!episode.date && episode.date <= date;
export const statuses = ["watchlist", "watching", "completed", "on_hold", "dropped"] as const;
export type Status = typeof statuses[number];
export const statusLabels: Record<Status, string> = { watchlist: "Watchlist", watching: "Watching", completed: "Completed", on_hold: "On hold", dropped: "Dropped" };
export const formatRuntime = (minutes: number) => [Math.floor(minutes / 60) ? Math.floor(minutes / 60) + "h" : "", minutes % 60 ? minutes % 60 + "m" : ""].filter(Boolean).join(" ") || "0m";
