/* eslint-disable @next/next/no-img-element -- next/og renders plain HTML into a PNG. */
import { ImageResponse } from "next/og";
import { z } from "zod";
import { identity } from "@/lib/supabase";
import { socialArt } from "@/lib/social-art";
import { rateLimited } from "@/lib/rate-limit";
import { stubSeat } from "@/lib/stubs";
import type { WatchEvent } from "@/lib/private";

const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const dateLabel = new Intl.DateTimeFormat("en", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { db, userId } = await identity();
  if (!db || !userId) return new Response(null, { status: 401, headers: privateHeaders });
  if (rateLimited("stub-image:" + userId, 20)) return new Response(null, { status: 429, headers: privateHeaders });
  const { id } = await params;
  const search = new URL(request.url).searchParams;
  const size = search.get("size") ?? "4x5";
  if (!z.uuid().safeParse(id).success || (size !== "4x5" && size !== "9x16")) return new Response(null, { status: 400, headers: privateHeaders });
  const { data, error } = await db.from("watch_events").select("*").match({ user_id: userId, id }).maybeSingle();
  if (error || !data) return new Response(null, { status: error ? 500 : 404, headers: privateHeaders });
  const event = data as WatchEvent;
  const seat = stubSeat(id);
  const poster = await socialArt(event.media.poster, "w342");
  const note = search.get("note") === "1" ? event.notes.slice(0, 280) : "";
  return new ImageResponse(<div style={{ display: "flex", backgroundColor: "#14111c", color: "#2d182d", width: "100%", height: "100%", justifyContent: "center", alignItems: "center", padding: 60 }}>
    <div style={{ display: "flex", flexDirection: "column", width: "100%", alignItems: "center", backgroundColor: "#f6d9cf", borderRadius: 36, padding: 44 }}>
      <div style={{ display: "flex", color: "#753954", fontSize: 28, fontWeight: 700 }}>CineVault · Ticket stub</div>
      {poster && <img src={poster} alt="" width={200} height={300} style={{ borderRadius: 18, objectFit: "cover", marginTop: 22 }} />}
      <div style={{ display: "flex", fontSize: event.media.title.length > 44 ? 38 : 52, textAlign: "center", fontWeight: 800, marginTop: 23 }}>{event.media.title}</div>
      <div style={{ display: "flex", fontSize: 24, marginTop: 11 }}>{dateLabel.format(new Date(event.watched_at))} UTC{event.episode_number ? " · S" + event.season_number + " E" + event.episode_number : ""}</div>
      {event.mood && <div style={{ display: "flex", fontSize: 25, padding: 9, color: "#753954" }}>{event.mood}</div>}
      {note && <div style={{ display: "flex", fontSize: 22, textAlign: "center", marginTop: 14, wordBreak: "break-word" }}>{note}</div>}
      <div style={{ display: "flex", position: "relative", width: "100%", justifyContent: "space-between", marginTop: 28, paddingTop: 24, borderTop: "2px dashed #a06b7d", fontSize: 22 }}>
        <div style={{ position: "absolute", left: -56, top: -12, width: 24, height: 24, borderRadius: 24, backgroundColor: "#14111c" }} />
        <div style={{ position: "absolute", right: -56, top: -12, width: 24, height: 24, borderRadius: 24, backgroundColor: "#14111c" }} />
        <span>ADMIT ONE · {seat.number}</span><span>ROW {seat.row} · SEAT {seat.seat}</span>
      </div>
    </div>
  </div>, { ...(size === "9x16" ? { width: 810, height: 1440 } : { width: 800, height: 1000 }), headers: privateHeaders });
}
