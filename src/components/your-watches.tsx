import Link from "next/link";
import { identity } from "@/lib/supabase";
import type { WatchEvent } from "@/lib/private";
import { TicketStub } from "./ticket-stub";
import { ShareStub } from "./share-stub";

export async function YourWatches({ type, id }: { type: "movie" | "tv"; id: number }) {
  const { db, userId } = await identity();
  if (!db || !userId) return null;
  const { data } = await db.from("watch_events").select("*").match({ user_id: userId, media_type: type, tmdb_id: id })
    .order("watched_at", { ascending: false }).limit(3);
  const events = (data ?? []) as WatchEvent[];
  if (!events.length) return null;
  return <section className="archive-index-section">
    <div className="section-heading"><h2>Your watches</h2><Link className="text-link" href="/diary">Open diary</Link></div>
    <div className="ticket-wall">{events.map(event => <div key={event.id} className="ticket-slot"><TicketStub event={event} /><ShareStub id={event.id} /></div>)}</div>
  </section>;
}
