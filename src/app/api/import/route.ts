import { z } from "zod";
import { identity } from "@/lib/supabase";
import { getDetail, liveCatalog, searchTitles } from "@/lib/tmdb";
import { matchImport, MAX_FILE, parseImport } from "@/lib/import-parse";
import { mediaKey, statuses, today, type Title } from "@/lib/media";
import { rateLimited } from "@/lib/rate-limit";

const row = z.object({
  title: z.string().trim().min(1).max(350), type: z.enum(["movie","tv"]).optional(), id: z.number().int().positive().max(2147483647).optional(),
  year: z.number().int().min(1800).max(2100).optional(), status: z.enum(statuses).optional(), rating: z.number().min(.5).max(10).multipleOf(.5).optional(),
  notes: z.string().max(6000).optional(), favorite: z.boolean().optional(), watchedAt: z.iso.datetime().refine(value => value.slice(0, 10) <= today()).optional(),
});
const payload = z.discriminatedUnion("action", [
  z.object({ action: z.literal("match"), rows: z.array(row).min(1).max(8) }),
  z.object({ action: z.literal("commit"), rows: z.array(row.extend({ selectedId: z.number().int().positive().max(2147483647), selectedType: z.enum(["movie","tv"]) })).min(1).max(30) }),
]);

function failure(error: string, status = 400) { return Response.json({ error }, { status }); }
function importSnapshot(title: Title) {
  const { id, type, title: name, originalTitle, date, overview, poster, backdrop, score, genres, language, keywords, countries, runtime } = title;
  return { id, type, title: name, originalTitle, date, overview, poster, backdrop, score, genres, language, keywords, countries, runtime,
    actors: "cast" in title ? (title as import("@/lib/media").Detail).cast.slice(0, 6).map(person => person.name) : undefined,
    directors: "director" in title ? (title as import("@/lib/media").Detail).director : undefined,
  };
}

export async function POST(request: Request) {
  const { db, userId } = await identity();
  if (!db || !userId) return failure("Sign in to import titles.", 401);
  if (rateLimited("import:" + userId, 180)) return Response.json({ error: "Too many import requests. Retry in one minute." }, { status: 429, headers: { "Retry-After": "60" } });
  const size = Number(request.headers.get("content-length") || 0);
  const kind = request.headers.get("content-type") || "";
  if (kind.startsWith("multipart/form-data")) {
    if (size > MAX_FILE + 16384) return failure("Choose a file no larger than 4 MB.", 413);
    try {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size > MAX_FILE) return failure("Choose a supported file no larger than 4 MB.");
      const rows = parseImport(file.name, new Uint8Array(await file.arrayBuffer()));
      return Response.json({ rows });
    } catch (error) {
      return failure(error instanceof SyntaxError ? "This file has invalid syntax." : error instanceof Error ? error.message.slice(0, 240) : "Could not read this file.");
    }
  }
  if (!kind.startsWith("application/json")) return failure("Unsupported request type.", 415);
  if (size > 250000) return failure("Import batch too large.", 413);
  const parsed = payload.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return failure("Invalid import rows.");
  if (!liveCatalog()) return failure("Live TMDB is required to match titles.", 503);
  try {
    if (parsed.data.action === "match") {
      const matches = await Promise.all(parsed.data.rows.map(async entry => {
        const exact = entry.id && entry.type ? await getDetail(entry.type, entry.id) : null;
        const items = exact ? [importSnapshot(exact)] : await searchTitles(entry.title.slice(0, 100), request.signal);
        return { items, confident: exact ? importSnapshot(exact) : matchImport(entry, items) };
      }));
      const ids = [...new Set(matches.flatMap(match => match.items.map(item => item.id)))];
      const { data: owned, error } = ids.length ? await db.from("library").select("tmdb_id,media_type").eq("user_id", userId).in("tmdb_id", ids) : { data: [], error: null };
      if (error) return failure("Could not check existing library entries.", 503);
      return Response.json({ matches, existing: owned?.map(item => mediaKey({ id: item.tmdb_id, type: item.media_type })) || [] });
    }
    const rows = parsed.data.rows;
    const prepared = [];
    for (let offset = 0; offset < rows.length; offset += 6) {
      prepared.push(...await Promise.all(rows.slice(offset, offset + 6).map(async entry => {
        const detail = await getDetail(entry.selectedType, entry.selectedId);
        if (!detail) throw new Error("Unavailable title");
        return { media: importSnapshot(detail), status: entry.status || null, rating: entry.rating ?? null,
          notes: entry.notes || "", favorite: entry.favorite || false, watchedAt: entry.watchedAt, runtime: detail.runtime };
      })));
    }
    const { data, error } = await db.rpc("import_confirmed", { p_items: prepared });
    if (error) return failure("Could not save this batch. Your previous batches are safe.", 503);
    return Response.json({ inserted: data, duplicates: prepared.length - data });
  } catch {
    return failure("TMDB could not finish matching the selected titles. Try again shortly.", 503);
  }
}
