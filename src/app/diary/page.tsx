import Form from "next/form";
import Link from "next/link";
import { Search, Ticket } from "lucide-react";
import { requireIdentity, type WatchEvent } from "@/lib/private";
import { today } from "@/lib/media";
import { moods } from "@/lib/stubs";
import { TicketStub } from "@/components/ticket-stub";
import { ShareStub } from "@/components/share-stub";
import { editEvent } from "./actions";

export const metadata = { title: "Watch diary" };
type Filters = { page?: string; notice?: string; type?: string; mood?: string; rewatch?: string; view?: string };
const monthName = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });

export default async function Diary({ searchParams }: { searchParams: Promise<Filters> }) {
  const [{ db, userId }, params] = await Promise.all([requireIdentity("/diary"), searchParams]);
  const page = Math.max(1, Math.min(10000, Number.parseInt(params.page ?? "", 10) || 1));
  const type = params.type === "movie" || params.type === "tv" ? params.type : "";
  const mood = moods.find(mood => mood === params.mood) ?? "";
  const rewatch = params.rewatch === "1";
  const list = params.view === "list";
  const url = (next: number, compact = list) => "/diary?" + new URLSearchParams({ type, mood, rewatch: rewatch ? "1" : "", view: compact ? "list" : "stubs", page: String(next) });
  let query = db.from("watch_events").select("*", { count: "exact" }).eq("user_id", userId);
  if (type) query = query.eq("media_type", type);
  if (mood) query = query.eq("mood", mood);
  if (rewatch) query = query.eq("rewatch", true);
  const { data, count, error } = await query.order("watched_at", { ascending: false }).order("id").range((page - 1) * 25, page * 25 - 1);
  if (error) throw new Error("Could not load viewing history.");
  const events = (data ?? []) as WatchEvent[];
  const ids = [...new Set(events.map(event => event.tmdb_id))];
  const ratings = ids.length ? await db.from("library").select("media_type,tmdb_id,rating").eq("user_id", userId).in("tmdb_id", ids) : { data: [] };
  const ratingByTitle = new Map((ratings.data ?? []).map(row => [row.media_type + ":" + row.tmdb_id, row.rating as number | null]));
  const months = new Map<string, WatchEvent[]>();
  for (const event of events) {
    const month = new Date(event.watched_at).toISOString().slice(0, 7);
    const group = months.get(month);
    if (group) group.push(event);
    else months.set(month, [event]);
  }
  return <div className="page-stack diary-workspace">
    <header className="page-heading archive-intro"><div><h1>Watch diary</h1><p>Your movie viewings, watched episodes and rewatches.</p></div><Link href="/discover" className="secondary-button"><Search size={16} />Find a title to log</Link></header>
    <Form className="diary-toolbar" action="/diary">
      <input type="hidden" name="view" value={list ? "list" : "stubs"} />
      <label>Type<select name="type" defaultValue={type}><option value="">All types</option><option value="movie">Movies</option><option value="tv">Series episodes</option></select></label>
      <label>Mood<select name="mood" defaultValue={mood}><option value="">All moods</option>{moods.map(mood => <option key={mood} value={mood}>{mood}</option>)}</select></label>
      <label className="checkbox-label"><input name="rewatch" type="checkbox" value="1" defaultChecked={rewatch} />Rewatches only</label>
      <button className="secondary-button">Apply filters</button>
      <Link href={url(1,!list)} className="quiet-button">{list ? "Ticket wall" : "Compact list"}</Link>
    </Form>
    {params.notice && <p role="status" className={["saved","removed"].includes(params.notice) ? "form-success" : "form-error"}>{params.notice === "saved" ? "Diary entry saved." : params.notice === "removed" ? "Diary entry removed." : "Could not update this entry."}</p>}
    {months.size ? [...months].map(([month, entries]) => <section key={month} className="archive-index-section">
      <h2>{monthName.format(new Date(month + "-01T00:00:00Z"))}</h2>
      <div className={"ticket-wall" + (list ? " ticket-list" : "")}>{entries.map(event => <div key={event.id} className="ticket-slot">
        <TicketStub event={event} rating={ratingByTitle.get(event.media_type + ":" + event.tmdb_id)} />
        <div className="ticket-controls">
          <ShareStub id={event.id} />
          <details className="ticket-edit"><summary className="quiet-button">Edit viewing entry</summary>
            <form className="stacked-form" action={editEvent}>
              <input type="hidden" name="id" value={event.id} />
              <label>Watched date (UTC)<input name="date" type="date" max={today()} defaultValue={new Date(event.watched_at).toISOString().slice(0, 10)} required /></label>
              <label>Viewing notes<textarea name="notes" maxLength={6000} defaultValue={event.notes} /></label>
              <label>Who with<input name="companions" maxLength={120} defaultValue={event.companions ?? ""} /></label>
              <label>Where<input name="venue" maxLength={80} defaultValue={event.venue ?? ""} /></label>
              <label>Mood<select name="mood" defaultValue={event.mood ?? ""}><option value="">Choose a mood</option>{moods.map(mood => <option key={mood} value={mood}>{mood}</option>)}</select></label>
              <button className="secondary-button" name="operation" value="edit">Save entry</button>
            </form>
            <details className="details-row"><summary className="destructive">Remove entry</summary><form action={editEvent}>
              <input type="hidden" name="id" value={event.id} /><button className="secondary-button destructive" name="operation" value="delete">Confirm removal</button>
            </form></details>
          </details>
        </div>
      </div>)}</div>
    </section>) : <div className="empty-state">
      <svg className="empty-state-illustration" viewBox="0 0 116 86" fill="none" aria-hidden="true"><path d="M12 41 30 18h62l12 23-17 25H29z" fill="var(--raised)" stroke="var(--lavender)" strokeWidth="2" /><path d="M13 44h90v29H13z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" /><path d="M42 52h33M53 61h10M91 9v13m-6-7h12" stroke="var(--butter)" strokeWidth="2" strokeLinecap="round" /></svg>
      <h2>{type || mood || rewatch ? "No tickets match these filters" : "No viewings recorded"}</h2>
      <p>Your tickets will land here after you log a movie or episode.</p>
      <Link className="primary-button" href={type || mood || rewatch ? "/diary" : "/discover"}><Ticket size={17} />{type || mood || rewatch ? "Clear filters" : "Find your first watch"}</Link>
    </div>}
    {(page > 1 || page * 25 < (count ?? 0)) && <nav className="pagination" aria-label="Diary pages">{page > 1 && <Link className="secondary-button" href={url(page - 1)}>Previous</Link>}<span>Page {page}</span>{page * 25 < (count ?? 0) && <Link className="secondary-button" href={url(page + 1)}>Next</Link>}</nav>}
  </div>;
}
