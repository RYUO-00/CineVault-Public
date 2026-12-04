import Link from "next/link";
import Form from "next/form";
import { Bookmark, LibraryBig } from "lucide-react";
import { Artwork } from "./artwork";
import { Poster } from "./poster";
import { QuickActions } from "./library-actions";
import { mediaHref, mediaKey, statusLabels, statuses, today, yearOf } from "@/lib/media";
import { type LibraryEntry, requireIdentity } from "@/lib/private";
import { bulkLibrary } from "@/app/library/actions";

export async function LibraryPage({ searchParams, watchlist = false }: { searchParams: Promise<Record<string, string | undefined>>; watchlist?: boolean }) {
  const path = watchlist ? "/watchlist" : "/library";
  const [{ db, userId }, params] = await Promise.all([requireIdentity(path), searchParams]);
  const { data: preference } = await db.from("profiles").select("library_view,library_sort").eq("user_id", userId).maybeSingle();
  const sortList = [["added", "Recently added"], ["title", "Title"], ["rating", "Personal rating"], ["released", "Release date"], ["watched", "Recently watched"], ...(watchlist ? [["priority", "Highest priority"]] : [])];
  const sort = sortList.some(([key]) => key === params.sort) ? params.sort! : watchlist ? "priority" : preference?.library_sort || "added";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const type = params.type === "movie" || params.type === "tv" || params.type === "anime" ? params.type : "";
  const status = watchlist ? "watchlist" : statuses.find(value => value === params.status);
  const favorite = params.favorite === "1";
  const view = params.view === "grid" || params.view === "list" ? params.view : watchlist ? "list" : preference?.library_view || "grid";
  const page = typeof params.page === "string" && /^\d+$/.test(params.page) ? Math.min(10000, Math.max(1, Number(params.page))) : 1;
  const size = 36;
  let query = db.from("library").select("*", { count: "exact" }).eq("user_id", userId);
  if (type === "anime") query = query.eq("language", "ja").contains("media", { genres: [16] });
  else if (type) query = query.eq("media_type", type);
  if (status) query = query.eq("status", status);
  if (favorite) query = query.eq("favorite", true);
  if (q) query = query.ilike("title", "%" + q.replace(/[\\%_]/g, "\\$&") + "%");
  const field = ({ added: "created_at", title: "title", rating: "rating", released: "release_date", watched: "last_watched_at", priority: "priority" } as Record<string, string>)[sort] || "created_at";
  const { data, count, error } = await query.order(field, { ascending: sort === "title", nullsFirst: false }).order("tmdb_id").order("media_type").range((page - 1) * size, page * size - 1);
  const items = (data || []) as LibraryEntry[];
  const pages = Math.max(1, Math.ceil((count || 0) / size));
  const url = (changes: Record<string, string>) => path + "?" + new URLSearchParams({ q, type, status: status || "", favorite: favorite ? "1" : "", sort, view, ...changes }).toString();
  return <div className="page-stack">
    <header className="page-heading"><h1>{watchlist ? "Watchlist" : "My library"}</h1><p>{watchlist ? "Keep track of what you want to watch next." : "Your movies, series and watch progress."}</p></header>
    <Form action={path} className="filter-form">
      <label>Search library<input type="search" name="q" defaultValue={q} maxLength={100} placeholder="Title" /></label>
      <label>Type<select name="type" defaultValue={type}><option value="">All titles</option><option value="movie">Movies</option><option value="tv">TV series</option><option value="anime">Anime</option></select></label>
      {!watchlist && <label>Status<select name="status" defaultValue={status || ""}><option value="">All statuses</option>{statuses.map(key => <option key={key} value={key}>{statusLabels[key]}</option>)}</select></label>}
      <label>Sort<select name="sort" defaultValue={sort}>{sortList.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>View<select name="view" defaultValue={view}><option value="grid">Poster grid</option><option value="list">Compact list</option></select></label>
      {!watchlist && <label className="checkbox-label"><input type="checkbox" name="favorite" value="1" defaultChecked={favorite} />Favorites only</label>}
      <button className="primary-button">Apply filters</button>
    </Form>
    {params.notice && <p role="status" className={params.notice === "updated" ? "form-success" : "form-error"}>{params.notice === "updated" ? "Selected titles updated." : params.notice === "select" ? "Choose one or more titles and a status." : "Could not update selected titles."}</p>}
    {error ? <div className="empty-state"><h2>Could not load your {watchlist ? "watchlist" : "library"}</h2><a className="secondary-button" href={url({ page: String(page) })}>Try again</a></div> : !items.length ?
      <div className="empty-state">{watchlist ? <Bookmark size={29} /> : <LibraryBig size={29} />}<h2>{q || type || favorite || (status && !watchlist) ? "No matching titles" : "Nothing here yet"}</h2><p>Find a title in Discover and add it from its details.</p><Link href="/discover" className="primary-button">Browse Discover</Link></div> :
      <section className="content-section">
        <div className="section-heading"><h2>{count?.toLocaleString()} {count === 1 ? "title" : "titles"}</h2></div>
        {!watchlist && <form id="bulk-selection" action={bulkLibrary} className="inline-form">
          <input type="hidden" name="next" value={url({ page: String(page) })} />
          <label>Change selected titles to<select name="status" required defaultValue=""><option value="" disabled>Choose status</option>{["watchlist","watching","on_hold","dropped"].map(key => <option value={key} key={key}>{statusLabels[key as keyof typeof statusLabels]}</option>)}<option value="clear">No status</option></select></label>
          <button className="secondary-button">Update selection</button>
        </form>}
        <div className={view === "grid" ? "poster-grid" : "library-list"}>
          {items.map(item => <article key={mediaKey(item.media)} className={view === "grid" ? "library-tile" : "library-row"}>
            {view === "grid" ? <Poster title={item.media} /> : <Link href={mediaHref(item.media)} className="library-title"><Artwork path={item.media.poster} /><span><strong>{item.media.title}</strong><small>{[yearOf(item.media.date), item.status && statusLabels[item.status], item.rating && item.rating + "/10"].filter(Boolean).join(" / ")}</small></span></Link>}
            {watchlist && item.media.date >= today() && <span className="subtle-notice">Upcoming {item.media.date}</span>}
            <QuickActions title={item.media} watchlist={watchlist} priority={item.priority} />
            {!watchlist && <label className="checkbox-label"><input type="checkbox" form="bulk-selection" name="selection" value={mediaKey(item.media)} />Select<span className="sr-only"> {item.media.title}</span></label>}
          </article>)}
        </div>
      </section>}
    {pages > 1 && <nav className="pagination" aria-label="Library pages">{page > 1 && <Link className="secondary-button" href={url({ page: String(page - 1) })}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="secondary-button" href={url({ page: String(page + 1) })}>Next</Link>}</nav>}
  </div>;
}
