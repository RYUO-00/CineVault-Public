import Link from "next/link";
import Form from "next/form";
import { Bookmark, LibraryBig } from "lucide-react";
import { Artwork } from "./artwork";
import { CategoryNav } from "./category-nav";
import { Poster } from "./poster";
import { QuickActions } from "./library-actions";
import { categoryLabel, categoryOf, mediaHref, mediaKey, parseCategory, statusLabels, statuses, today, yearOf } from "@/lib/media";
import { type LibraryEntry, requireIdentity } from "@/lib/private";
import { bulkLibrary, saveLibraryLayout } from "@/app/library/actions";
import { ReleaseCalendar } from "./release-calendar";

const sortFields = {
  added: ["Recently added", "created_at"], title: ["Alphabetical", "title"], rating: ["Personal rating", "rating"],
  released: ["Release date", "archive_release"], watched: ["Recently watched", "last_watched_at"], community: ["TMDB rating", "archive_score"],
  runtime: ["Runtime", "archive_runtime"], status: ["Completion status", "status"], priority: ["Highest priority", "priority"],
} as const;

export async function LibraryPage({ searchParams, watchlist = false }: { searchParams: Promise<Record<string, string | undefined>>; watchlist?: boolean }) {
  const path = watchlist ? "/watchlist" : "/library";
  const params = await searchParams;
  const filters = new URLSearchParams(Object.entries(params).filter((item): item is [string, string] => typeof item[1] === "string")).toString();
  const next = filters ? path + "?" + filters : path;
  const { db, userId } = await requireIdentity(next);
  const [profile, collections] = await Promise.all([
    db.from("profiles").select("library_view,library_sort,library_density").eq("user_id", userId).maybeSingle(),
    watchlist ? { data: [] } : db.from("collections").select("id,name").eq("user_id", userId).order("name").limit(100),
  ]);
  const sortList = Object.entries(sortFields).filter(([key]) => watchlist || key !== "priority");
  const sort = sortList.some(([key]) => key === params.sort) ? params.sort as keyof typeof sortFields : watchlist ? "priority" : (profile.data?.library_sort as keyof typeof sortFields | undefined) || "added";
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const type = parseCategory(params.type);
  const status = watchlist ? undefined : statuses.find(value => value !== "watchlist" && value === params.status);
  const favorite = params.favorite === "1";
  const view = params.view === "grid" || params.view === "list" ? params.view : watchlist ? "list" : profile.data?.library_view || "grid";
  const density = params.density === "dense" || params.density === "comfortable" ? params.density : profile.data?.library_density || "comfortable";
  const format = type === "anime" && (params.format === "movie" || params.format === "tv") ? params.format : "";
  const unknown = !watchlist && params.progress === "unknown" && type !== "movie" && format !== "movie";
  const page = typeof params.page === "string" && /^\d+$/.test(params.page) ? Math.min(10000, Math.max(1, Number(params.page))) : 1;
  const size = 30;
  let query = db.from("library").select("*", { count: "exact" }).eq("user_id", userId);
  if (type) query = query.eq("archive_category", type);
  if (format) query = query.eq("media_type", format);
  if (status) query = query.eq("status", status);
  if (unknown) query = query.eq("media_type", "tv").is("last_watched_at", null);
  if (watchlist) query = query.or("watchlisted.eq.true,and(watchlisted.is.null,status.eq.watchlist)");
  if (favorite) query = query.eq("favorite", true);
  if (q) query = query.ilike("archive_search", "%" + q.replace(/[\\%_]/g, "\\$&") + "%");
  const { data, count, error } = await query.order(sortFields[sort][1], { ascending: sort === "title", nullsFirst: false }).order("tmdb_id").order("media_type").range((page - 1) * size, page * size - 1);
  const items = (data || []) as LibraryEntry[];
  const pages = Math.max(1, Math.ceil((count || 0) / size));
  const url = (changes: Record<string, string>) => path + "?" + new URLSearchParams({ q, type, format, status: status || "", progress: unknown ? "unknown" : "", favorite: favorite ? "1" : "", sort, view, density, ...changes }).toString();
  const heading = watchlist ? "Watchlist" : favorite ? "Favorites" : "My library";
  return <div className="page-stack">
    <header className="page-heading archive-intro"><h1>{heading}</h1><div className="action-row">{watchlist ? <Link href={url({ calendar: params.calendar === "1" ? "" : "1" })} className="secondary-button">{params.calendar === "1" ? "Show watchlist" : "Release calendar"}</Link> : favorite ? <Link href="/library" className="secondary-button">All library titles</Link> : <Link href={url({ favorite: "1" })} className="secondary-button">Favorites</Link>}</div></header>
    <CategoryNav value={type} all href={key => url({ type: key, format: "", calendar: params.calendar || "" })} />
    {watchlist && params.calendar === "1" ? <ReleaseCalendar category={type} /> : <>
    <Form action={path} className="filter-form" key={url({})}>
      <input type="hidden" name="type" value={type} />
      <label>{watchlist ? "Search watchlist" : "Search library"}<input type="search" name="q" defaultValue={q} maxLength={100} placeholder="Title or original title" /></label>
      {type === "anime" && <label>Format<select name="format" defaultValue={format}><option value="">Films and series</option><option value="movie">Anime films</option><option value="tv">Anime series</option></select></label>}
      {!watchlist && <label>Status<select name="status" defaultValue={status || ""}><option value="">All statuses</option>{statuses.filter(key => key !== "watchlist").map(key => <option key={key} value={key}>{key === "completed" && type === "movie" ? "Watched" : statusLabels[key]}</option>)}</select></label>}
      <label>Sort<select name="sort" defaultValue={sort}>{sortList.map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>View<select name="view" defaultValue={view}><option value="grid">Poster grid</option><option value="list">Compact list</option></select></label>
      <label>Density<select name="density" defaultValue={density}><option value="comfortable">Comfortable</option><option value="dense">Dense</option></select></label>
      {!watchlist && <label className="checkbox-label"><input type="checkbox" name="favorite" value="1" defaultChecked={favorite} />Favorites only</label>}
      {!watchlist && type !== "movie" && <label className="checkbox-label"><input type="checkbox" name="progress" value="unknown" defaultChecked={unknown} />Series without logged viewings</label>}
      <button className="primary-button">Apply filters</button>
      <Link href={type ? path + "?type=" + type : path} className="quiet-button">Reset filters</Link>
    </Form>
    {!watchlist && (params.view || params.density || params.sort) && <form action={saveLibraryLayout} className="action-row">
      <input type="hidden" name="view" value={view} /><input type="hidden" name="density" value={density} /><input type="hidden" name="sort" value={sort} /><input type="hidden" name="next" value={url({ page: String(page) })} />
      <button className="quiet-button">Save as default layout</button>
    </form>}
    {params.notice && <p role="status" className={["updated", "saved"].includes(params.notice) ? "form-success" : "form-error"}>{params.notice === "updated" ? "Selected titles updated." : params.notice === "saved" ? "Library preferences saved." : params.notice === "select" ? "Select titles and choose an action." : "Could not save the changes."}</p>}
    {error ? <div className="empty-state"><h2>Could not load your {watchlist ? "watchlist" : "library"}</h2><a className="secondary-button" href={url({ page: String(page) })}>Try again</a></div> : !items.length ?
      <div className="empty-state">{watchlist ? <Bookmark size={29} /> : <LibraryBig size={29} />}<h2>{q || type || favorite || status ? "No matching titles" : "Nothing here yet"}</h2><Link href={type ? "/browse/" + type : "/discover"} className="primary-button">Browse titles</Link></div> :
      <section className="content-section">
        <div className="section-heading"><h2>{count?.toLocaleString()} {count === 1 ? "title" : "titles"}</h2>{[q, status && statusLabels[status], favorite && "Favorites", format && (format === "tv" ? "Series" : "Films")].filter(Boolean).length > 0 && <p>{[q, status && statusLabels[status], favorite && "Favorites", format && (format === "tv" ? "Series" : "Films")].filter(Boolean).join(" · ")}</p>}</div>
        {!watchlist && <details className="archive-filters"><summary>Edit selected titles</summary><form id="bulk-selection" action={bulkLibrary} className="inline-form">
          <input type="hidden" name="next" value={url({ page: String(page) })} />
          <label>Change status<select name="status" defaultValue=""><option value="">Keep status</option>{["watching","on_hold","dropped"].map(key => <option value={key} key={key}>{statusLabels[key as keyof typeof statusLabels]}</option>)}<option value="clear">Clear status</option></select></label>
          {!!collections.data?.length && <label>Add to collection<select name="collection"><option value="">Choose a collection</option>{collections.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
          <button className="secondary-button">Update selection</button>
        </form></details>}
        <div className={(view === "grid" ? "poster-grid" : "library-list") + (density === "dense" ? " library-dense" : "")}>
          {items.map(item => <article key={mediaKey(item.media)} className={view === "grid" ? "library-tile" : "library-row"}>
            {view === "grid" ? <Poster title={item.media} animeOverride={item.anime_override} /> : <Link href={mediaHref(item.media)} className="library-title" prefetch={false}><Artwork path={item.media.poster} sizes="42px" /><span><strong>{item.media.title}</strong><small>{[categoryLabel(categoryOf(item.media, item.anime_override)), yearOf(item.media.date), item.status && item.status !== "watchlist" && (item.status === "completed" && item.media_type === "movie" ? "Watched" : statusLabels[item.status]), item.rating && item.rating + "/10"].filter(Boolean).join(" / ")}</small></span></Link>}
            {view === "grid" && <small className="muted">{[item.status === "completed" && item.media_type === "movie" ? "Watched" : item.status && item.status !== "watchlist" ? statusLabels[item.status] : "", item.rating && item.rating + "/10"].filter(Boolean).join(" · ")}</small>}
            {item.media_type === "tv" && !item.last_watched_at && <small className="muted">No episode progress logged</small>}
            {watchlist && <small className="muted">{item.media.date ? (item.media.date >= today() ? "Upcoming · " : "Released · ") + item.media.date : "Release date unknown"}</small>}
            <QuickActions title={item.media} watchlist={watchlist} priority={item.priority} favorite={item.favorite} />
            {!watchlist && <label className="checkbox-label"><input type="checkbox" form="bulk-selection" name="selection" value={mediaKey(item.media)} />Select<span className="sr-only"> {item.media.title}</span></label>}
          </article>)}
        </div>
      </section>}
    {pages > 1 && <nav className="pagination" aria-label="Library pages">{page > 1 && <Link className="secondary-button" href={url({ page: String(page - 1) })}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="secondary-button" href={url({ page: String(page + 1) })}>Next</Link>}</nav>}
    </>}
  </div>;
}
