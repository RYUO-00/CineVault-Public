import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays } from "lucide-react";
import { Artwork } from "./artwork";
import { identity } from "@/lib/supabase";
import { mediaHref, mediaKey, today } from "@/lib/media";
import { nextUnwatched, weeklyAirings } from "@/lib/up-next";
import type { LibraryEntry, Progress } from "@/lib/private";

export async function HomeUpNext() {
  const { db, userId } = await identity();
  if (!db || !userId) return null;
  const watching = await db.from("library").select("*").eq("user_id", userId).eq("media_type", "tv").eq("status", "watching")
    .order("last_watched_at", { ascending: false, nullsFirst: false }).limit(6);
  const current = (watching.data ?? []) as LibraryEntry[];
  const picks = await Promise.all(current.map(async entry => {
    // Read only the exact progress needed for this user's series.
    const tracked: Progress[] = [];
    for (let offset = 0; ; offset += 900) {
      const batch = await db.from("episode_progress").select("season_number,episode_number").eq("user_id", userId).eq("tmdb_id", entry.tmdb_id)
        .gt("season_number", 0).order("season_number").order("episode_number").range(offset, offset + 899);
      if (batch.error) return null;
      tracked.push(...batch.data);
      if (batch.data.length < 900) break;
    }
    const progress = await nextUnwatched(entry.tmdb_id, tracked);
    return progress ? { entry, ...progress } : null;
  }));
  const available = picks.filter(pick => pick !== null);
  if (!available.length) return null;
  return <section className="archive-index-section">
      <div className="section-heading"><h2>Continue watching</h2><Link className="text-link" href="/library?status=watching">Watching <ArrowRight size={16} /></Link></div>
      <div className="resume-list">{available.map(({entry,next,total,watched}) => <Link href={mediaHref(entry.media) + "?season=" + next.season + "#episodes"} key={mediaKey(entry.media)}>
        <Artwork path={entry.media.backdrop} kind="still" /><span><strong>{entry.media.title}</strong>
          <small>S{next.season} E{next.number}{entry.spoiler ? "" : " · " + next.name}</small>
          {total > 0 && <><progress className="home-progress" max={total} value={watched} aria-label={entry.media.title + " viewing progress"} /><small>{watched} / {total} episodes watched</small></>}</span><ArrowUpRight size={18} />
      </Link>)}</div>
    </section>;
}

export async function HomeAirings() {
  const { db, userId } = await identity();
  if (!db || !userId) return null;
  const { data } = await db.from("library").select("*").eq("user_id", userId).eq("media_type", "tv")
    .or("status.is.null,status.neq.dropped").order("created_at", { ascending: false }).limit(24);
  const start = new Date(today() + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 6);
  const airing = await weeklyAirings((data ?? []) as LibraryEntry[], start.toISOString().slice(0,10), end.toISOString().slice(0,10));
  if (!airing.length) return null;
  return <section className="archive-index-section"><h2><CalendarDays size={19} aria-hidden /> Airing this week</h2>
      <ol className="airing-strip">{airing.map(({entry,date,season,number}) => <li key={mediaKey(entry.media) + ":" + season + ":" + number}><Link href={mediaHref(entry.media) + "?season=" + season + "#episodes"}>
        <time dateTime={date}>{new Intl.DateTimeFormat("en",{ weekday:"short", month:"short", day:"numeric",timeZone:"UTC" }).format(new Date(date + "T00:00:00Z"))}</time>
        <strong>{entry.media.title}</strong><small>S{season} E{number}</small></Link></li>)}</ol>
    </section>;
}
