"use server";

import { categoryOf, mediaKey, type Title } from "@/lib/media";
import { identity, profile } from "@/lib/supabase";
import { getDetail, getDiscovery, getWatchProviders } from "@/lib/tmdb";
import { nextUnwatched } from "@/lib/up-next";
import { rateLimited } from "@/lib/rate-limit";
import { rankTonight, tonightInput, type TonightCandidate } from "@/lib/tonight";
import type { LibraryEntry, Progress } from "@/lib/private";

export async function pickTonight(input: unknown) {
  const result = tonightInput.safeParse(input);
  if (!result.success) return { error: "Choose a time, mood, company and format." };
  const choice = result.data;
  const { db, userId } = await identity();
  if (!db || !userId) return { error: "Sign in again to pick something from your watchlist." };
  if (rateLimited("tonight:" + userId, 10)) return { error: "Give the picker a minute before shuffling again." };
  const [{ data, error }, preferences] = await Promise.all([
    db.from("library").select("*").eq("user_id", userId).eq("archive_category", choice.format)
      .or("watchlisted.eq.true,status.eq.on_hold,and(watchlisted.is.null,status.eq.watchlist)")
      .order("priority", { ascending: false }).limit(30),
    profile(),
  ]);
  if (error) return { error: "Could not load your watchlist. Try again." };
  const region = typeof preferences?.region === "string" && /^[A-Z]{2}$/.test(preferences.region) ? preferences.region : null;
  const saved = (data ?? []) as LibraryEntry[];
  const ids = saved.filter(item => item.media_type === "tv").map(item => item.tmdb_id);
  const { data: progress } = ids.length ? await db.from("episode_progress").select("tmdb_id,season_number,episode_number").eq("user_id", userId).in("tmdb_id", ids).limit(1000) : { data: [] };
  const byTitle = new Map<number, Progress[]>();
  for (const episode of progress ?? []) {
    const rows = byTitle.get(episode.tmdb_id) ?? [];
    rows.push(episode);
    byTitle.set(episode.tmdb_id, rows);
  }
  async function candidate(media: Title, source: TonightCandidate["source"], priority = 0): Promise<TonightCandidate | null> {
    if (choice.skip.includes(mediaKey(media))) return null;
    if (media.type === "movie") {
      const minutes = media.runtime ?? (await getDetail("movie", media.id).catch(() => null))?.runtime ?? null;
      return { media, source, priority, minutes };
    }
    const progress = await nextUnwatched(media.id, byTitle.get(media.id) ?? []);
    return progress ? { media, source, priority, minutes: progress.next.runtime ?? progress.media.runtime, episode: progress.next } : null;
  }
  const possible = (await Promise.all(saved.filter(item => item.status !== "completed" && item.media.date <= new Date().toISOString().slice(0,10))
    .slice(0,12).map(item => candidate(item.media, item.status === "on_hold" ? "on hold" : "watchlist", item.priority)))).filter(item => item !== null);
  if (rankTonight(possible, choice).length < 3) {
    const types = choice.format === "anime" ? ["tv","movie"] as const : [choice.format];
    const discovered = await Promise.all(types.map(type => getDiscovery({ type, category: choice.format, mode: "popular" }).catch(() => null)));
    const catalog = [...new Map(discovered.flatMap(page => page?.items ?? [])
      .filter(item => categoryOf(item) === choice.format && item.date && item.date <= new Date().toISOString().slice(0,10))
      .map(item => [mediaKey(item), item])).values()].filter(item => !choice.skip.includes(mediaKey(item))).slice(0,16);
    if (catalog.length) {
      const ids = catalog.map(item => item.id);
      const [owned, watched] = await Promise.all([
        db!.from("library").select("media_type,tmdb_id,status").eq("user_id", userId).in("tmdb_id", ids),
        db!.from("watch_events").select("media_type,tmdb_id").eq("user_id", userId).in("tmdb_id", ids),
      ]);
      if (!owned.error && !watched.error) {
        const excluded = new Set([...saved, ...(owned.data ?? []).filter(item => item.status === "completed" || item.status === "dropped"), ...(watched.data ?? [])].map(item => item.media_type + ":" + item.tmdb_id));
        const extra = await Promise.all(catalog.filter(item => !excluded.has(mediaKey(item))).slice(0, 10).map(item => candidate(item, "catalog")));
        possible.push(...extra.filter(item => item !== null));
      }
    }
  }
  const picks = await Promise.all(rankTonight(possible, choice).map(async pick => ({
    ...pick, providers: region ? await getWatchProviders(pick.media.type, pick.media.id, region).catch(() => null) : null,
  })));
  return { picks, region };
}
