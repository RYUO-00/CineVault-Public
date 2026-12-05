"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { identity } from "@/lib/supabase";
import { getDetail, getSeason } from "@/lib/tmdb";
import { isReleased, today } from "@/lib/media";
import { watchInput } from "@/lib/stubs";
import { rateLimited } from "@/lib/rate-limit";
import type { WatchEvent } from "@/lib/private";

const titleKey = z.object({ type: z.enum(["movie","tv"]), id: z.number().int().positive().max(2147483647) });

export async function logWatch(key: unknown, input: unknown): Promise<{ stub: WatchEvent } | { error: string }> {
  const target = titleKey.safeParse(key);
  const parsed = watchInput.safeParse(input);
  if (!target.success || !parsed.success) return { error: "Check the date and viewing details." };
  const { type, id } = target.data;
  const values = parsed.data;
  const { db, userId } = await identity();
  if (!db || !userId) return { error: "Sign in again to log a watch." };
  if (rateLimited("log-ticket:" + userId, 20)) return { error: "Wait a minute before logging another watch." };
  if ((type === "tv") !== !!values.episode) return { error: "Choose an episode to log." };
  try {
    const [detail, episodes] = await Promise.all([getDetail(type, id), values.episode ? getSeason(id, values.episode.season) : []]);
    if (!detail) return { error: "That title is unavailable." };
    const episode = episodes.find(item => item.number === values.episode?.number && isReleased(item));
    if (type === "tv" && (!episode?.date || episode.date > values.date)) return { error: "Choose an aired episode and a viewing date on or after it aired." };
    const { title, originalTitle, date, overview, poster, backdrop, score, genres, language, countries, keywords, runtime, cast, director } = detail;
    const now = new Date().toISOString();
    const watchedAt = values.date === today() ? now : values.date + "T12:00:00.000Z";
    const { data, error } = await db.rpc("log_ticket", {
      p_media: { id, type, title, originalTitle, date, overview, poster, backdrop, score, genres, language, countries, keywords, runtime, actors: cast.slice(0, 6).map(person => person.name), directors: director },
      p_event: values.event, p_watched_at: watchedAt, p_rewatch: values.rewatch,
      p_runtime: detail.runtime, p_episode: episode ?? null, p_notes: values.notes, p_companions: values.companions,
      p_venue: values.venue, p_mood: values.mood, p_rating: values.rating,
    });
    if (error?.code === "23505") return { error: "This viewing is already logged. Choose Rewatch to record another one." };
    if (error || !data) return { error: "Could not print your ticket. Try again." };
    for (const path of ["/", "/diary", "/library", "/watchlist", "/stats", "/title/" + type + "/" + id]) revalidatePath(path);
    return { stub: data as WatchEvent };
  } catch {
    return { error: "The catalog could not load the viewing details. Try again." };
  }
}
