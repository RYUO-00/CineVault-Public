import { searchTitles } from "@/lib/tmdb";
import { z } from "zod";
import { rateLimited } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const client = process.env.VERCEL ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown" : "local";
  if (rateLimited("search:" + client, 90)) return Response.json({ error: "Too many searches. Try again in a minute." }, { status: 429, headers: { "Retry-After": "60" } });
  const parsed = z.string().trim().min(2).max(100).safeParse(new URL(request.url).searchParams.get("q"));
  if (!parsed.success) return Response.json({ error: "Enter between 2 and 100 characters." }, { status: 400 });
  try {
    const items = await searchTitles(parsed.data, request.signal);
    return Response.json({ items }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch {
    return Response.json({ error: "Search is temporarily unavailable. Try again shortly." }, { status: 503 });
  }
}
