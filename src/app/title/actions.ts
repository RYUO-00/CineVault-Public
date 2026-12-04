"use server";
import { z } from "zod";
import { identity } from "@/lib/supabase";
import { getDetail, getSeason } from "@/lib/tmdb";
import { isReleased, statuses } from "@/lib/media";

const target = z.object({ type: z.enum(["movie","tv"]), id: z.number().int().positive() });
const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("status"), status: z.enum(statuses).nullable() }),
  z.object({ action: z.literal("watchlist"), saved: z.boolean() }),
  z.object({ action: z.literal("classification"), anime: z.boolean().nullable() }),
  z.object({ action: z.literal("favorite"), favorite: z.boolean() }),
  z.object({ action: z.literal("rating"), rating: z.number().min(.5).max(10).multipleOf(.5).nullable() }),
  z.object({ action: z.literal("notes"), notes: z.string().max(6000), spoiler: z.boolean() }),
  z.object({ action: z.literal("priority"), priority: z.number().int().min(0).max(3) }),
  z.object({ action: z.literal("remove") }),
  z.object({ action: z.literal("collection"), collectionId: z.uuid(), add: z.boolean() }),
  z.object({ action: z.enum(["watch","rewatch"]), event: z.uuid() }),
  z.object({ action: z.literal("episode"), event: z.uuid(), season: z.number().int().min(0).max(10000),
    episode: z.number().int().positive().max(10000).optional(), mode: z.enum(["watch","unwatch","through","season","rewatch"]) }),
]);
export type TrackingAction = z.input<typeof action>;
export type TrackingTarget = z.input<typeof target>;

export async function updateTracking(input: TrackingTarget, operation: TrackingAction): Promise<{ error?: string }> {
  const parsed = target.safeParse(input);
  const change = action.safeParse(operation);
  if (!parsed.success || !change.success) return { error: "This change contains invalid data." };
  const { type, id } = parsed.data;
  const update = change.data;
  const { db, userId } = await identity();
  if (!db || !userId) return { error: "Sign in again to change your library." };
  const key = { user_id: userId, media_type: type, tmdb_id: id };
  if (update.action === "remove") {
    const { error } = await db.from("library").delete().match(key);
    return error ? { error: "Could not remove this title." } : {};
  }
  if (update.action === "collection" && !update.add) {
    const { error } = await db.from("collection_items").delete().match({ ...key, collection_id: update.collectionId });
    return error ? { error: "Could not remove this collection item." } : {};
  }
  try {
    const existing = await db.from("library").select("media").match(key).maybeSingle();
    if (existing.error) return { error: "Could not check the library." };
    const needsDetail = update.action === "watch" || update.action === "rewatch" || update.action === "episode";
    const detail = needsDetail || !existing.data ? await getDetail(type, id) : null;
    if (!detail && !existing.data) return { error: "This title is unavailable." };
    const media = detail ? {
      id, type, title: detail.title, originalTitle: detail.originalTitle, date: detail.date, overview: detail.overview,
      poster: detail.poster, backdrop: detail.backdrop, score: detail.score, language: detail.language, genres: detail.genres,
      countries: detail.countries, keywords: detail.keywords, runtime: detail.runtime,
      actors: detail.cast.slice(0, 6).map(person => person.name), directors: detail.director,
    } : existing.data?.media;
    if (update.action === "watch" || update.action === "rewatch") {
      if (update.action === "watch" && type !== "movie") return { error: "Track individual episodes for a series." };
      const { error } = await db.rpc("record_viewing", { p_media: media, p_action: update.action, p_event: update.event, p_runtime: detail?.runtime || null });
      return error ? { error: "Could not record this viewing." } : {};
    }
    if (update.action === "episode") {
      if (type !== "tv" || !detail?.seasons.some(season => season.number === update.season)) return { error: "This season is unavailable." };
      const episodes = await getSeason(id, update.season);
      const chosen = episodes.filter(episode => isReleased(episode) &&
        (update.mode === "season" || (update.mode === "through" ? episode.number <= (update.episode || 0) : episode.number === update.episode)));
      if (!chosen.length) return { error: "No released episodes were selected." };
      const p_action = update.mode === "unwatch" ? "unepisode" : update.mode === "rewatch" ? "rewatch" : "episodes";
      const { error } = await db.rpc("record_viewing", { p_media: media, p_action, p_event: update.event, p_episodes: chosen });
      return error ? { error: "Could not update episode progress." } : {};
    }
    if (update.action === "collection") {
      const { error } = await db.from("collection_items").upsert({ ...key, collection_id: update.collectionId, media }, {
        onConflict: "user_id,collection_id,media_type,tmdb_id", ignoreDuplicates: true,
      });
      return error ? { error: "Could not add to this collection." } : {};
    }
    const changes = update.action === "notes" ? { notes: update.notes, spoiler: update.spoiler } :
      update.action === "status" ? { status: update.status } :
      update.action === "watchlist" ? { watchlisted: update.saved } :
      update.action === "classification" ? { anime_override: update.anime } :
      update.action === "favorite" ? { favorite: update.favorite } :
      update.action === "priority" ? { priority: update.priority } :
      update.action === "rating" ? { rating: update.rating } : {};
    const { error } = await db.from("library").upsert({ ...key, media, ...changes }, { onConflict: "user_id,media_type,tmdb_id" });
    return error ? { error: "Could not save your change." } : {};
  } catch {
    return { error: "The catalog is temporarily unavailable. Try again shortly." };
  }
}
