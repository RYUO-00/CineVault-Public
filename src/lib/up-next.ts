import "server-only";
import { getDetail, getSeason } from "./tmdb";
import { isReleased } from "./media";
import type { LibraryEntry, Progress } from "./private";

export async function nextUnwatched(id: number, tracked: Progress[]) {
  const detail = await getDetail("tv", id).catch(() => null);
  if (!detail) return null;
  const seasons = detail.seasons.filter(season => season.number > 0).sort((a,b) => a.number - b.number);
  const known = new Map<number, Set<number>>();
  for (const episode of tracked) {
    const watched = known.get(episode.season_number) ?? new Set<number>();
    watched.add(episode.episode_number);
    known.set(episode.season_number, watched);
  }
  const total = seasons.reduce((sum, season) => sum + season.episodes, 0);
  const watched = seasons.reduce((sum, season) => sum + Math.min(known.get(season.number)?.size ?? 0, season.episodes), 0);
  for (const season of seasons) {
    if (season.episodes <= (known.get(season.number)?.size ?? 0)) continue;
    const episodes = await getSeason(id, season.number).catch(() => null);
    if (!episodes) return null;
    const next = episodes.find(episode => isReleased(episode) && !known.get(season.number)?.has(episode.number));
    if (next) return { next, total, watched, media: detail };
    // Later seasons do not precede an unaired regular-season episode.
    if (episodes.some(episode => !!episode.date && !isReleased(episode))) break;
  }
  return null;
}

export async function weeklyAirings(entries: LibraryEntry[], start: string, end: string) {
  const results = await Promise.all(entries.map(async entry => {
    const detail = await getDetail("tv", entry.tmdb_id).catch(() => null);
    const dates = [detail?.lastEpisode, detail?.nextEpisode].filter(item => item && item.season > 0 && item.date >= start && item.date <= end);
    const seasons = [...new Set(dates.map(item => item!.season))];
    const episodes = (await Promise.all(seasons.map(season => getSeason(entry.tmdb_id, season).catch(() => [])))).flat()
      .filter(episode => episode.date && episode.date >= start && episode.date <= end);
    const airing = episodes.length ? episodes : dates;
    return airing.flatMap(episode => episode?.date ? [{ entry, date: episode.date, season: episode.season, number: episode.number }] : []);
  }));
  return results.flat().sort((a,b) => a.date.localeCompare(b.date)).slice(0,10);
}
