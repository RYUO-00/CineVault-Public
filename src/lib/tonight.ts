import { z } from "zod";
import { type Title } from "./media";
import { moods, type Mood } from "./stubs";

export const tonightTimes = ["short", "twoHours", "any"] as const;
export const tonightCompany = ["solo", "partner", "friends", "family"] as const;
export const tonightFormats = ["movie", "tv", "anime"] as const;
export const tonightInput = z.object({
  time: z.enum(tonightTimes), mood: z.enum(moods), company: z.enum(tonightCompany), format: z.enum(tonightFormats),
  skip: z.array(z.string().regex(/^(movie|tv):[1-9]\d{0,9}$/)).max(9).default([]),
});
export type TonightInput = z.infer<typeof tonightInput>;
export type TonightCandidate = { media: Title; source: "watchlist" | "on hold" | "catalog"; priority: number; minutes: number | null;
  episode?: { season: number; number: number; name: string } };
const moodGenres: Record<Mood, readonly number[]> = {
  cozy: [10751,10762,16,35,10749], hyped: [28,10759,12,878], teary: [18,10749], laughing: [35],
  scared: [27,53,9648], thoughtful: [99,36,18,9648], bored: [12,80,10759,14], inspired: [18,36,12,14,10751],
};
const companyGenres: Record<TonightInput["company"], readonly number[]> = { solo: [], partner: [10749,35,18], friends: [28,35,27,10759], family: [10751,10762,16,12] };

export function rankTonight(candidates: TonightCandidate[], choice: TonightInput) {
  const seen = new Set(choice.skip);
  const limit = choice.time === "short" ? 89 : choice.time === "twoHours" ? 135 : Infinity;
  const ranked = candidates.flatMap(candidate => {
    const { media, source, minutes, priority } = candidate;
    if (minutes !== null && minutes > limit) return [];
    const mood = media.genres.some(genre => moodGenres[choice.mood].includes(genre));
    const company = media.genres.some(genre => companyGenres[choice.company].includes(genre));
    const runtimeFit = minutes === null || choice.time === "any" ? 0 :
      choice.time === "short" ? 5 : Math.max(1, 7 - Math.abs(120 - minutes) / 15);
    const score = priority * (source === "catalog" ? 0 : 4) + Number(mood) * 8 + Number(company) * 3 + runtimeFit + (media.score ?? 0) / 10;
    const reasons = [source === "watchlist" ? "From your watchlist" : source === "on hold" ? "From your on-hold titles" : "New from Discover",
      minutes !== null ? minutes + " min" : "runtime unavailable", mood ? "fits your " + choice.mood + " mood" : ""].filter(Boolean);
    return [{ ...candidate, score, reason: reasons.join(" · ") }];
  }).sort((a,b) => Number(a.source === "catalog") - Number(b.source === "catalog") || b.score - a.score || a.media.title.localeCompare(b.media.title) || a.media.id - b.media.id);
  return ranked.filter(candidate => {
    const key = candidate.media.type + ":" + candidate.media.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0,3);
}
