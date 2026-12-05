import "server-only";
import { redirect } from "next/navigation";
import { identity } from "./supabase";
import type { Status, Title } from "./media";
import type { Mood } from "./stubs";

export type LibraryEntry = {
  media: Title; media_type: Title["type"]; tmdb_id: number; status: Status | null; favorite: boolean;
  rating: number | null; notes: string; spoiler: boolean; priority: number; created_at: string; last_watched_at: string | null;
  anime_override: boolean | null; watchlisted: boolean | null;
};
export type WatchEvent = {
  id: string; media: Title; media_type: Title["type"]; tmdb_id: number; season_number: number | null;
  episode_number: number | null; episode_name: string | null; watched_at: string; runtime: number | null; rewatch: boolean; notes: string;
  companions?: string | null; venue?: string | null; mood?: Mood | null;
};
export type Collection = { id: string; name: string; description: string; cover_url: string; sort_order: string; created_at: string };
export type Progress = { season_number: number; episode_number: number };

export async function requireIdentity(next: string) {
  const { db, userId, email } = await identity();
  if (!db || !userId) redirect("/account?next=" + encodeURIComponent(next));
  return { db, userId, email };
}

export async function titleState(type: Title["type"], id: number) {
  const { db, userId } = await identity();
  if (!db || !userId) return { entry: null, progress: [], collections: [], membership: [] };
  const [entry, progress, collections, membership] = await Promise.all([
    db.from("library").select("*").eq("user_id", userId).eq("media_type", type).eq("tmdb_id", id).maybeSingle(),
    type === "tv" ? db.from("episode_progress").select("season_number,episode_number").eq("user_id", userId).eq("tmdb_id", id).limit(1000) : { data: [], error: null },
    db.from("collections").select("*").eq("user_id", userId).order("name").limit(100),
    db.from("collection_items").select("collection_id").eq("user_id", userId).eq("media_type", type).eq("tmdb_id", id),
  ]);
  if (entry.error || progress.error || collections.error || membership.error) throw new Error("Could not load title tracking.");
  return { entry: entry.data as LibraryEntry | null, progress: (progress.data || []) as Progress[], collections: (collections.data || []) as Collection[],
    membership: (membership.data || []).map(item => item.collection_id as string) };
}
