import { requireIdentity } from "@/lib/private";
import { csv } from "@/lib/import-parse";

export async function GET(request: Request) {
  const { db, userId } = await requireIdentity("/settings");
  const query = new URL(request.url).searchParams;
  const format = query.get("format") === "csv" ? "csv" : "json";
  const data = query.get("data") === "diary" ? "diary" : "library";
  const response = new Headers({
    "Cache-Control": "private, no-store",
    "Content-Type": format === "csv" ? "text/csv; charset=utf-8" : "application/json; charset=utf-8",
    "Content-Disposition": "attachment; filename=\"cinevault-" + (format === "csv" ? data : "backup") + "." + format + "\"",
  });
  // Stream pages in a stable primary-key order so exports are not capped by PostgREST's row limit.
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (value: string) => controller.enqueue(encoder.encode(value));
      const size = 500;
      try {
        if (format === "json") send('{"version":1,"library":[');
        if (format === "json" || data === "library") {
          if (format === "csv") send(csv([["title","type","tmdb_id","release_date","status","rating","favorite","notes","spoiler","priority","added_at","watchlisted","anime_override"]]) + "\r\n");
          for (let offset = 0; !request.signal.aborted; offset += size) {
            const { data: rows, error } = await db.from("library").select("media,media_type,tmdb_id,status,rating,favorite,notes,spoiler,priority,created_at,watchlisted,anime_override")
              .eq("user_id", userId).order("media_type").order("tmdb_id").range(offset, offset + size - 1);
            if (error) throw new Error("Could not export library.");
            if (!rows?.length) break;
            if (format === "json") send((offset ? "," : "") + rows.map(row => JSON.stringify(row)).join(","));
            else send(csv(rows.map(row => [row.media.title,row.media_type,row.tmdb_id,row.media.date,row.status,row.rating,row.favorite,row.notes,row.spoiler,row.priority,row.created_at,row.watchlisted ?? row.status === "watchlist",row.anime_override])) + "\r\n");
            if (rows.length < size) break;
          }
        }
        if (format === "json") send('],"diary":[');
        if (format === "json" || data === "diary") {
          if (format === "csv") send(csv([["title","type","tmdb_id","watched_at","season","episode","episode_name","runtime","rewatch","notes","companions","venue","mood"]]) + "\r\n");
          for (let offset = 0; !request.signal.aborted; offset += size) {
            const { data: rows, error } = await db.from("watch_events").select("id,media,media_type,tmdb_id,watched_at,season_number,episode_number,episode_name,runtime,rewatch,notes,companions,venue,mood")
              .eq("user_id", userId).order("watched_at", { ascending: false }).order("id").range(offset, offset + size - 1);
            if (error) throw new Error("Could not export diary.");
            if (!rows?.length) break;
            if (format === "json") send((offset ? "," : "") + rows.map(row => JSON.stringify(row)).join(","));
            else send(csv(rows.map(row => [row.media.title,row.media_type,row.tmdb_id,row.watched_at,row.season_number,row.episode_number,row.episode_name,row.runtime,row.rewatch,row.notes,row.companions,row.venue,row.mood])) + "\r\n");
            if (rows.length < size) break;
          }
        }
        if (format === "json") send("]}");
        controller.close();
      } catch (error) { controller.error(error); }
    },
  });
  return new Response(stream, { headers: response });
}
