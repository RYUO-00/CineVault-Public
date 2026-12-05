/* eslint-disable @next/next/no-img-element -- next/og renders plain HTML into a PNG. */
import { ImageResponse } from "next/og";
import { headers } from "next/headers";
import { getDetail } from "@/lib/tmdb";
import { yearOf } from "@/lib/media";
import { socialArt } from "@/lib/social-art";
import { rateLimited } from "@/lib/rate-limit";

export const alt = "CineVault title preview";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraph({ params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params;
  const peer = (await headers()).get("x-vercel-forwarded-for")?.split(",")[0] ?? "local";
  if (rateLimited("title-image:" + peer, 60)) return new Response(null, { status: 429 });
  if ((type !== "movie" && type !== "tv") || !/^\d{1,10}$/.test(id) || Number(id) < 1 || Number(id) > 2147483647) return new Response(null, { status: 404 });
  const detail = await getDetail(type, Number(id)).catch(() => null);
  if (!detail) return new Response(null, { status: 404 });
  const [backdrop, poster] = await Promise.all([socialArt(detail.backdrop, "w780"), socialArt(detail.poster, "w342")]);
  return new ImageResponse(<div style={{ display: "flex", width: "100%", height: "100%", alignItems: "flex-end", backgroundColor: "#14111c", color: "#fff4f1", padding: 62, position: "relative" }}>
    {(backdrop || poster) && <img src={(backdrop || poster)!} alt="" width={1200} height={630} style={{ position: "absolute", left: 0, top: 0, objectFit: "cover" }} />}
    <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: 1200, height: 630, backgroundImage: "linear-gradient(20deg, #14111c 26%, rgba(20,17,28,.76) 60%, rgba(20,17,28,.15))" }} />
    {poster && <img src={poster} alt="" width={184} height={276} style={{ borderRadius: 18, objectFit: "cover", marginRight: 44 }} />}
    <div style={{ display: "flex", flexDirection: "column", maxWidth: 810, paddingBottom: 12 }}>
      <span style={{ color: "#ff967e", fontSize: 31, fontWeight: 700 }}>CineVault</span>
      <span style={{ fontSize: detail.title.length > 46 ? 52 : 72, fontWeight: 700, marginTop: 18 }}>{detail.title}</span>
      <span style={{ fontSize: 29, color: "#e5d1ed", marginTop: 14 }}>{[yearOf(detail.date), type === "movie" ? "Movie" : "Series"].filter(Boolean).join(" · ")}</span>
    </div>
  </div>, { ...size, headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" } });
}
