import "server-only";
import { cache } from "react";
import { curated, featured } from "./curated";
import { categoryOf, isAnime, today, type Detail, type Episode, type MediaCategory, type MediaType, type Title } from "./media";

type Person = { id: number; name: string; character?: string; job?: string; profile_path?: string | null };
type Raw = {
  id: number; media_type?: string; title?: string; name?: string; original_title?: string;
  original_name?: string; release_date?: string; first_air_date?: string; overview?: string;
  poster_path?: string; backdrop_path?: string; vote_average?: number; vote_count?: number;
  genre_ids?: number[]; genres?: { id: number }[]; original_language?: string; adult?: boolean;
  tagline?: string; runtime?: number; status?: string; number_of_episodes?: number;
  seasons?: { season_number: number; name: string; episode_count: number }[];
  credits?: { cast?: Person[]; crew?: Person[] }; created_by?: Person[];
  production_companies?: { name: string }[];
  videos?: { results: { site: string; key: string; type: string; official?: boolean }[] };
  recommendations?: Results; similar?: Results;
  origin_country?: string[];
  production_countries?: { iso_3166_1: string }[];
  keywords?: { keywords?: { name: string }[]; results?: { name: string }[] };
  next_episode_to_air?: { air_date?: string; season_number: number; episode_number: number; name: string } | null;
  last_episode_to_air?: { air_date?: string; season_number: number; episode_number: number; name: string } | null;
};
type Results = { results: Raw[]; total_pages: number };
export type Discover = { type?: MediaType; category?: MediaCategory; mode?: string; genre?: number; year?: number; language?: string; region?: string; country?: string; rating?: number; sort?: string; page?: number };
export const liveCatalog = () => Boolean(process.env.TMDB_API_READ_ACCESS_TOKEN);
export async function getWatchProviders(type: MediaType, id: number, region: string) {
  if (!liveCatalog()) return null;
  type Provider = { provider_name: string };
  const { results } = await tmdb<{ results: Record<string, { link?: string; flatrate?: Provider[]; free?: Provider[]; ads?: Provider[] }> }>(
    "/" + type + "/" + id + "/watch/providers", {}, 21600);
  const data = results[region];
  if (!data) return null;
  const names = [...new Set([...(data.flatrate ?? []), ...(data.free ?? []), ...(data.ads ?? [])].map(item => item.provider_name))].slice(0, 6);
  if (!names.length) return null;
  return { names, link: data.link?.startsWith("https://www.themoviedb.org/") ? data.link : null, region };
}
export class CatalogError extends Error {}
async function tmdb<T>(path: string, query: Record<string, string> = {}, lifetime = 3600, signal?: AbortSignal): Promise<T> {
  const token = process.env.TMDB_API_READ_ACCESS_TOKEN;
  if (!token) throw new CatalogError("Live TMDB is unavailable.");
  const url = new URL("https://api.themoviedb.org/3" + path);
  url.search = new URLSearchParams({ language: "en-US", ...query }).toString();
  const attempts = signal ? 2 : 3;
  for (let attempt = 0; attempt < attempts; attempt++) {
    let retryDelay = 300;
    try {
      const timeout = AbortSignal.timeout(signal ? 4500 : 6500);
      const response = await fetch(url, {
        headers: { Authorization: "Bearer " + token, Accept: "application/json" },
        signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
        ...(lifetime ? { next: { revalidate: lifetime } } : { cache: "no-store" as const }),
      });
      if (response.ok) return await response.json() as T;
      if (response.status === 404) throw new CatalogError("TMDB could not find this title.");
      if (response.status !== 429 && response.status < 500) throw new CatalogError("TMDB rejected the request.");
      retryDelay = Math.min(1000, Math.max(300, Number(response.headers.get("retry-after") || 0) * 1000));
    } catch (error) {
      if (signal?.aborted || error instanceof CatalogError) throw error;
    }
    if (attempt + 1 < attempts) await new Promise(resolve => setTimeout(resolve, retryDelay * (attempt + 1)));
  }
  throw new CatalogError("TMDB is taking longer than usual. Try again shortly.");
}

function normalize(result: Raw, type: MediaType): Title {
  const title = result.title || result.name || "Untitled";
  return {
    id: result.id, type, title, originalTitle: result.original_title || result.original_name || title,
    date: result.release_date || result.first_air_date || "", overview: result.overview || "",
    poster: result.poster_path || null, backdrop: result.backdrop_path || null,
    score: result.vote_count && result.vote_average ? result.vote_average : null,
    genres: result.genre_ids || result.genres?.map(genre => genre.id) || [], language: result.original_language || "",
    countries: result.origin_country || result.production_countries?.map(country => country.iso_3166_1),
    keywords: (result.keywords?.keywords || result.keywords?.results)?.map(keyword => keyword.name.toLowerCase()),
  };
}

export async function searchTitles(term: string, signal?: AbortSignal) {
  if (!liveCatalog()) return curated.filter(title => (title.title + " " + title.originalTitle).toLowerCase().includes(term.toLowerCase())).slice(0, 15);
  const data = await tmdb<Results>("/search/multi", { query: term, include_adult: "false" }, 0, signal);
  return data.results.flatMap(item => !item.adult && (item.media_type === "movie" || item.media_type === "tv") ? [normalize(item, item.media_type)] : []).slice(0, 16);
}

export async function getDiscovery(filters: Discover = {}) {
  const { type = "movie", category, mode = "popular", genre, year, language, region, country, rating, sort, page = 1 } = filters;
  const isCategory = (title: Title) => !category || categoryOf(title) === category;
  if (!liveCatalog()) {
    const items = curated.filter(title => title.type === type && isCategory(title) && (!genre || title.genres.includes(genre)) &&
      (!year || title.date.startsWith(String(year))) && (!language || title.language === language) &&
      (!rating || (title.score ?? 0) >= rating) && (mode !== "anime" || isAnime(title)) &&
      (mode !== "upcoming" || title.date > new Date().toISOString().slice(0, 10)) && mode !== "airing");
    if (sort === "title.asc") items.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "date.desc") items.sort((a, b) => b.date.localeCompare(a.date));
    return { items, pages: 1, live: false };
  }
  const anime = category === "anime" || mode === "anime";
  const hasExplicitFilters = !!(genre || year || language || country || rating || sort);
  const hasFilters = hasExplicitFilters || anime || mode === "recent" || mode === "seasonal" || mode === "upcoming";
  const endpoint = mode === "trending" && !hasExplicitFilters ? "/trending/" + type + "/week" :
    mode === "popular" && !hasFilters ? "/" + type + "/popular" :
    mode === "top" && !hasFilters ? "/" + type + "/top_rated" :
    mode === "upcoming" && !hasFilters && type === "movie" ? "/movie/upcoming" :
    mode === "airing" && !hasFilters && type === "tv" ? "/tv/on_the_air" :
    "/discover/" + type;
  const query: Record<string, string> = { page: String(page) };
  if (region && type === "movie") query.region = region;
  if (endpoint.startsWith("/discover")) {
    const dateField = type === "movie" ? "primary_release_date" : "first_air_date";
    const releaseSort = type === "movie" ? "primary_release_date.desc" : "first_air_date.desc";
    query.sort_by = sort === "date.desc" ? releaseSort : sort === "title.asc" ? (type === "movie" ? "title.asc" : "original_name.asc") : sort || (mode === "top" ? "vote_average.desc" : "popularity.desc");
    if (genre || anime) query.with_genres = [...new Set((anime ? [16, genre] : [genre]).filter(Boolean))].join(",");
    if (year) query[type === "movie" ? "primary_release_year" : "first_air_date_year"] = String(year);
    if (language || anime) query.with_original_language = anime ? "ja" : language!;
    if (country) query.with_origin_country = country;
    if (rating) query["vote_average.gte"] = String(rating);
    if (mode === "top" || rating) query["vote_count.gte"] = "50";
    if (mode === "upcoming") query[dateField + ".gte"] = today();
    if (mode === "recent") {
      query[dateField + ".gte"] = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
      query[dateField + ".lte"] = today();
    }
    if (mode === "seasonal") {
      const now = new Date();
      const month = Math.floor(now.getUTCMonth() / 3) * 3;
      query[dateField + ".gte"] = new Date(Date.UTC(now.getUTCFullYear(), month, 1)).toISOString().slice(0, 10);
      query[dateField + ".lte"] = new Date(Date.UTC(now.getUTCFullYear(), month + 3, 0)).toISOString().slice(0, 10);
    }
    if (mode === "airing") {
      query["air_date.gte"] = new Date().toISOString().slice(0, 10);
      query["air_date.lte"] = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    }
  }
  query.include_adult = "false";
  const results = await tmdb<Results>(endpoint, query, 900);
  return { items: results.results.filter(item => !item.adult).map(item => normalize(item, type)).filter(isCategory), pages: Math.min(500, results.total_pages), live: true };
}

export const getDetail = cache(async (type: MediaType, id: number): Promise<Detail | null> => {
  if (!liveCatalog()) {
    const title = curated.find(item => item.type === type && item.id === id);
    const feature = featured.find(item => item.type === type && item.id === id);
    if (!title) return null;
    return { ...title, runtime: feature?.runtime ?? null, tagline: feature?.tagline ?? "", status: "", episodeCount: 0,
      seasons: [], cast: [], director: [], companies: [], trailer: null, recommendations: [], related: [] };
  }
  try {
    const path = "/" + type + "/" + id;
    const item = await tmdb<Raw>(path, { append_to_response: "credits,videos,recommendations,similar,keywords" }, 3600).catch(error => {
      if (!(error instanceof CatalogError) || !error.message.includes("longer than usual")) throw error;
      return tmdb<Raw>(path);
    });
    const trailers = item.videos?.results.filter(video => video.site === "YouTube" && video.type === "Trailer" && /^[\w-]{11}$/.test(video.key));
    return {
      ...normalize(item, type), runtime: item.runtime || null, tagline: item.tagline || "", status: item.status || "",
      episodeCount: item.number_of_episodes || 0, seasons: (item.seasons || []).map(season => ({
        number: season.season_number, name: season.name, episodes: season.episode_count,
      })),
      nextEpisode: item.next_episode_to_air?.air_date ? { date: item.next_episode_to_air.air_date, season: item.next_episode_to_air.season_number, number: item.next_episode_to_air.episode_number, name: item.next_episode_to_air.name } : undefined,
      lastEpisode: item.last_episode_to_air?.air_date ? { date: item.last_episode_to_air.air_date, season: item.last_episode_to_air.season_number, number: item.last_episode_to_air.episode_number, name: item.last_episode_to_air.name } : undefined,
      cast: (item.credits?.cast || []).slice(0, 16).map(person => ({ id: person.id, name: person.name, character: person.character || "", photo: person.profile_path || null })),
      director: (type === "movie" ? item.credits?.crew?.filter(person => person.job === "Director") : item.created_by)?.map(person => person.name) || [],
      companies: item.production_companies?.map(company => company.name) || [],
      trailer: trailers?.find(video => video.official)?.key || trailers?.[0]?.key || null,
      recommendations: (item.recommendations?.results || []).filter(result => !result.adult).slice(0, 10).map(result => normalize(result, type)),
      related: (item.similar?.results || []).filter(result => !result.adult).slice(0, 10).map(result => normalize(result, type)),
    };
  } catch (error) {
    if (error instanceof CatalogError && error.message.includes("could not find")) return null;
    throw error;
  }
});

export const getSeason = cache(async (id: number, number: number): Promise<Episode[]> => {
  type RawEpisode = { episode_number: number; season_number: number; name: string; overview: string; still_path: string | null; air_date: string | null; runtime: number | null };
  return (await tmdb<{ episodes: RawEpisode[] }>("/tv/" + id + "/season/" + number))
    .episodes.map(episode => ({ number: episode.episode_number, season: episode.season_number, name: episode.name,
      overview: episode.overview, still: episode.still_path, date: episode.air_date, runtime: episode.runtime }));
});
