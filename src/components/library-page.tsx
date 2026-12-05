import Link from "next/link";
import { Suspense } from "react";
import { LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import { EmptyState } from "./empty-state";
import { Artwork } from "./artwork";
import { CategoryNav } from "./category-nav";
import { Poster } from "./poster";
import { QuickActions } from "./library-actions";
import { LibraryFilters, LibrarySelection } from "./library-interactions";
import { categoryLabel, categoryOf, mediaHref, mediaKey, parseCategory, statusLabels, statuses, today, yearOf } from "@/lib/media";
import { type LibraryEntry, requireIdentity } from "@/lib/private";
import { getDetail } from "@/lib/tmdb";
import { bulkLibrary, saveLibraryLayout } from "@/app/library/actions";
import { ReleaseCalendar } from "./release-calendar";

const sortFields = {
  added: ["Recently added", "created_at"], title: ["Alphabetical", "title"], rating: ["Personal rating", "rating"],
  released: ["Release date", "archive_release"], watched: ["Recently watched", "last_watched_at"], community: ["TMDB rating", "archive_score"],
  runtime: ["Runtime", "archive_runtime"], status: ["Completion status", "status"], priority: ["Highest priority", "priority"],
} as const;

async function SeriesProgress({ db, userId, id }: Pick<Awaited<ReturnType<typeof requireIdentity>>, "db" | "userId"> & { id: number }) {
  const { count, error } = await db.from("episode_progress").select("episode_number", { count: "exact", head: true })
    .eq("user_id", userId).eq("tmdb_id", id).gt("season_number", 0);
  if (error || !count) return null;
  const detail = await getDetail("tv", id).catch(() => null);
  const total = detail?.seasons.filter(season => season.number > 0).reduce((sum, season) => sum + season.episodes, 0);
  return <span className="series-progress">
    <span>{total && count <= total ? count + " of " + total + " episodes" : count + (count === 1 ? " episode logged" : " episodes logged")}</span>
    {!!total && count <= total && <progress aria-label="Episode progress" value={count} max={total} />}
  </span>;
}

export async function LibraryPage({ searchParams, watchlist = false }: { searchParams: Promise<Record<string, string | undefined>>; watchlist?: boolean }) {
  const path = watchlist ? "/watchlist" : "/library";
  const params = await searchParams;
  const filters = new URLSearchParams(Object.entries(params).filter((item): item is [string, string] => typeof item[1] === "string")).toString();
  const next = filters ? path + "?" + filters : path;
  const { db, userId } = await requireIdentity(next);
  const [profile, collections] = await Promise.all([
    db.from("profiles").select("library_view,library_sort,library_density").eq("user_id", userId).maybeSingle(),
    db.from("collections").select("id,name").eq("user_id", userId).order("name").limit(100),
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
  return <div className="library-workspace page-stack">
    <header className="page-heading archive-intro"><div><h1>{heading}</h1>{!error && params.calendar !== "1" && <p className="library-count">{count?.toLocaleString()} {count === 1 ? "title" : "titles"}</p>}</div><div className="action-row">{watchlist ? <Link href={url({ calendar: params.calendar === "1" ? "" : "1" })} className="secondary-button">{params.calendar === "1" ? "Show watchlist" : "Release calendar"}</Link> : favorite ? <Link href="/library" className="secondary-button">All library titles</Link> : <Link href={url({ favorite: "1" })} className="secondary-button">Favorites</Link>}</div></header>
    <CategoryNav value={type} all href={key => url({ type: key, format: "", calendar: params.calendar || "" })} />
    {watchlist && params.calendar === "1" ? <ReleaseCalendar category={type} /> : <>
    {!watchlist && <nav aria-label="Filter by viewing status" className="library-status-tabs">
      <Link href={url({ status: "" })} aria-current={!status ? "page" : undefined} scroll={false}>All statuses</Link>
      {statuses.filter(key => key !== "watchlist").map(key => <Link key={key} href={url({ status: key })}
        aria-current={status === key ? "page" : undefined} scroll={false}>{key === "completed" && type === "movie" ? "Watched" : statusLabels[key]}</Link>)}
    </nav>}
    <LibraryFilters path={path}>
      <input type="hidden" name="type" value={type} />
      <label className="library-search"><Search size={18} aria-hidden /><span className="sr-only">{watchlist ? "Search watchlist" : "Search library"}</span><input key={q} type="search" name="q" defaultValue={q} maxLength={100} placeholder="Search titles" /><button className="quiet-button" type="submit">Search</button></label>
      {type === "anime" && <label>Format<select name="format" defaultValue={format}><option value="">Films and series</option><option value="movie">Anime films</option><option value="tv">Anime series</option></select></label>}
      <input type="hidden" name="status" value={status || ""} />
      <label>Sort<select name="sort" defaultValue={sort}>{sortList.map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <input type="hidden" name="view" value={view} />
      <nav className="library-layout-tabs" aria-label="Library view">
        <Link className="icon-button" href={url({ view: "grid" })} aria-label="Poster grid" title="Poster grid" aria-current={view === "grid" ? "page" : undefined} scroll={false}><LayoutGrid size={17} /></Link>
        <Link className="icon-button" href={url({ view: "list" })} aria-label="Compact list" title="Compact list" aria-current={view === "list" ? "page" : undefined} scroll={false}><List size={18} /></Link>
      </nav>
      <details className="library-filter-tray"><summary><SlidersHorizontal size={16} /> More filters</summary><div className="library-filter-options">
      <label>Density<select name="density" defaultValue={density}><option value="comfortable">Comfortable</option><option value="dense">Dense</option></select></label>
      {!watchlist && <label className="checkbox-label"><input type="checkbox" name="favorite" value="1" defaultChecked={favorite} />Favorites only</label>}
      {!watchlist && type !== "movie" && <label className="checkbox-label"><input type="checkbox" name="progress" value="unknown" defaultChecked={unknown} />Series without logged viewings</label>}

      <Link href={type ? path + "?type=" + type : path} className="quiet-button">Reset filters</Link></div></details>
    </LibraryFilters>
    {!watchlist && (params.view || params.density || params.sort) && <form action={saveLibraryLayout} className="action-row">
      <input type="hidden" name="view" value={view} /><input type="hidden" name="density" value={density} /><input type="hidden" name="sort" value={sort} /><input type="hidden" name="next" value={url({ page: String(page) })} />
      <button className="quiet-button">Save as default layout</button>
    </form>}
    {params.notice && <p role="status" className={["updated", "saved"].includes(params.notice) ? "form-success" : "form-error"}>{params.notice === "updated" ? "Selected titles updated." : params.notice === "saved" ? "Library preferences saved." : params.notice === "select" ? "Select titles and choose an action." : "Could not save the changes."}</p>}
    {error ? <div className="empty-state"><h2>Could not load your {watchlist ? "watchlist" : "library"}</h2><a className="secondary-button" href={url({ page: String(page) })}>Try again</a></div> : !items.length ?
      <EmptyState kind={q || type || favorite || status ? "search" : watchlist ? "watchlist" : "library"} /> :
      <LibrarySelection resetKey={url({ page: String(page) })} bulk={!watchlist && <form id="bulk-selection" action={bulkLibrary} className="inline-form">
          <input type="hidden" name="next" value={url({ page: String(page) })} />
          <label>Change status<select name="status" defaultValue=""><option value="">Keep status</option>{["watching","on_hold","dropped"].map(key => <option value={key} key={key}>{statusLabels[key as keyof typeof statusLabels]}</option>)}<option value="clear">Clear status</option></select></label>
          {!!collections.data?.length && <label>Add to collection<select name="collection"><option value="">Choose a collection</option>{collections.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
          <button className="secondary-button">Update selection</button>
        </form>}>
        <div className={(view === "grid" ? "poster-grid" : "library-list") + (density === "dense" ? " library-dense" : "")}>
          {items.map(item => <article key={mediaKey(item.media)} className={view === "grid" ? "library-tile" : "library-row"}>
            {view === "grid" ? <Poster title={item.media} animeOverride={item.anime_override} /> : <Link href={mediaHref(item.media)} className="library-title" prefetch={false}><Artwork path={item.media.poster} sizes="42px" /><span><strong>{item.media.title}</strong><small>{[categoryLabel(categoryOf(item.media, item.anime_override)), yearOf(item.media.date)].filter(Boolean).join(" / ")}</small></span></Link>}
            {watchlist && <small className="muted">{item.media.date ? (item.media.date >= today() ? "Upcoming · " : "Released · ") + item.media.date : "Release date unknown"}</small>}
            <QuickActions title={{ id: item.tmdb_id, title: item.media.title, type: item.media_type }} watchlist={watchlist} poster={view === "grid"} collections={collections.data || []} state={{
              status: item.status, priority: item.priority, rating: item.rating, favorite: item.favorite, saved: item.watchlisted ?? item.status === "watchlist",
            }} />
            {!watchlist && item.media_type === "tv" && item.status === "watching" && <Suspense fallback={null}><SeriesProgress db={db} userId={userId} id={item.tmdb_id} /></Suspense>}
            {!watchlist && <label className="card-selection"><input type="checkbox" form="bulk-selection" name="selection" value={mediaKey(item.media)} /><span className="sr-only">Select {item.media.title}</span></label>}
          </article>)}
        </div>
      </LibrarySelection>}
    {pages > 1 && <nav className="pagination" aria-label="Library pages">{page > 1 && <Link className="secondary-button" href={url({ page: String(page - 1) })}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="secondary-button" href={url({ page: String(page + 1) })}>Next</Link>}</nav>}
    </>}
  </div>;
}
