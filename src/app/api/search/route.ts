import { searchTitles } from "@/lib/tmdb";
import { z } from "zod";
import { rateLimited } from "@/lib/rate-limit";
import { categoryOf, mediaKey, parseCategory, type Title } from "@/lib/media";
import { identity } from "@/lib/supabase";
import type { LibraryEntry } from "@/lib/private";

export async function GET(request: Request) {
  const client = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown" : "local";
  if (rateLimited("search:" + client, 90)) return Response.json({ error: "Too many searches. Try again in a minute." }, { status: 429, headers: { "Retry-After": "60" } });
  const params = new URL(request.url).searchParams;
  const parsed = z.string().trim().min(2).max(100).safeParse(params.get("q"));
  if (!parsed.success) return Response.json({ error: "Enter between 2 and 100 characters." }, { status: 400 });
  const category = parseCategory(params.get("category"));
  const localOnly = params.get("scope") === "library";
  try {
    const [owner, titles] = await Promise.all([identity(), localOnly ? Promise.resolve([]) : searchTitles(parsed.data, request.signal)]);
    let library: Pick<LibraryEntry, "media" | "anime_override" | "watchlisted" | "status">[] = [];
    if (owner.db && owner.userId) {
      const query = owner.db.from("library").select("media,anime_override,watchlisted,status").eq("user_id", owner.userId);
      const { data, error } = localOnly
        ? await query.ilike("archive_search", "%" + parsed.data.replace(/[\\%_]/g, "\\$&") + "%").order("title").limit(25)
        : titles.length ? await query.in("tmdb_id", [...new Set(titles.map(title => title.id))]) : { data: [], error: null };
      if (error) throw new Error("Could not search the library");
      library = (data || []) as typeof library;
    }
    const byKey = new Map(library.map(item => [mediaKey(item.media), item]));
    const items = (localOnly ? library.map(entry => entry.media) : titles).flatMap((title: Title) => {
      const entry = byKey.get(mediaKey(title));
      const classification = categoryOf(title, entry?.anime_override);
      return category && category !== classification ? [] : [{
        ...title, classification, inLibrary: !!entry, saved: entry?.watchlisted ?? entry?.status === "watchlist", watched: entry?.status === "completed",
      }];
    });
    return Response.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return Response.json({ error: "Search is temporarily unavailable. Try again shortly." }, { status: 503 });
  }
}
