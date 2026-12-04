import Link from "next/link";
import { NotebookPen } from "lucide-react";
import { requireIdentity, type WatchEvent } from "@/lib/private";
import { Artwork } from "@/components/artwork";
import { formatRuntime, mediaHref, today } from "@/lib/media";
import { editEvent } from "./actions";

export const metadata = { title: "Watch diary" };
export default async function Diary({ searchParams }: { searchParams: Promise<{ page?: string; notice?: string }> }) {
  const [{ db, userId }, { page, notice }] = await Promise.all([requireIdentity("/diary"), searchParams]);
  const number = typeof page === "string" && /^\d+$/.test(page) ? Math.min(10000, Math.max(1, Number(page))) : 1;
  const { data, count, error } = await db.from("watch_events").select("*", { count: "exact" }).eq("user_id", userId).order("watched_at", { ascending: false }).order("id").range((number - 1) * 25, number * 25 - 1);
  const events = (data || []) as WatchEvent[];
  const { data: ratings, error: ratingsError } = await db.from("library").select("media_type,tmdb_id,rating").eq("user_id", userId).in("tmdb_id", [...new Set(events.map(item => item.tmdb_id))].concat([0]));
  if (error || ratingsError) throw new Error("Could not load viewing history.");
  const currentRatings = new Map((ratings || []).map(item => [item.media_type + ":" + item.tmdb_id, item.rating as number | null]));
  const dateLabel = new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  return <div className="page-stack">
    <header className="page-heading"><h1>Watch diary</h1><p>Your movie viewings, watched episodes and rewatches.</p></header>
    {notice && <p role="status" className={notice === "saved" || notice === "removed" ? "form-success" : "form-error"}>{notice === "saved" ? "Diary entry saved." : notice === "removed" ? "Diary entry removed." : "Could not update this entry."}</p>}
    {events.length ? <div className="diary-list">{events.map(item => {
      const rating = currentRatings.get(item.media_type + ":" + item.tmdb_id);
      return <article className="panel diary-entry" key={item.id}>
        <Link href={mediaHref(item.media)} className="diary-art"><Artwork path={item.media.poster} /></Link>
        <div className="content-section">
          <time dateTime={item.watched_at}>{dateLabel.format(new Date(item.watched_at))}</time>
          <h2><Link href={mediaHref(item.media)}>{item.media.title}</Link></h2>
          <small>{[item.episode_number && "S" + item.season_number + " E" + item.episode_number + " / " + (item.episode_name || "Episode"), item.rewatch && "Rewatch", item.runtime && formatRuntime(item.runtime), rating && rating + "/10 personal rating"].filter(Boolean).join(" / ")}</small>
          {item.notes && <p>{item.notes}</p>}
          <details className="details-row"><summary>Edit viewing entry</summary><form className="stacked-form" action={editEvent}>
            <input type="hidden" name="id" value={item.id} /><label>Watched date (UTC)<input type="date" name="date" max={today()} defaultValue={item.watched_at.slice(0, 10)} required /></label>
            <label>Viewing notes<textarea name="notes" maxLength={6000} defaultValue={item.notes} /></label><button className="secondary-button" name="operation" value="edit">Save entry</button>
          </form><details className="details-row"><summary className="destructive">Remove entry</summary><form action={editEvent}><input type="hidden" name="id" value={item.id} /><button className="secondary-button destructive" name="operation" value="delete">Confirm removal</button></form></details>
          </details>
        </div>
      </article>;
    })}</div> : <div className="empty-state"><NotebookPen size={29} /><h2>No viewings recorded</h2><p>Mark a movie or an episode watched to add it to your diary.</p><Link href="/discover" className="primary-button">Find a title</Link></div>}
    {(count || 0) > 25 && <nav className="pagination" aria-label="Diary pages">{number > 1 && <Link className="secondary-button" href={"/diary?page=" + (number - 1)}>Previous</Link>}<span>Page {number}</span>{number * 25 < (count || 0) && <Link className="secondary-button" href={"/diary?page=" + (number + 1)}>Next</Link>}</nav>}
  </div>;
}
