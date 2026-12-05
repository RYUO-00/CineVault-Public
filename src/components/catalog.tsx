import Link from "next/link";
import Form from "next/form";
import { redirect } from "next/navigation";
import { ArrowUpRight, Compass } from "lucide-react";
import { CategoryNav } from "./category-nav";
import { PosterGrid } from "./poster";
import { getDiscovery } from "@/lib/tmdb";
import { genres, mediaCategories, mediaKey, parseCategory, type MediaCategory } from "@/lib/media";
import { identity, profile } from "@/lib/supabase";

const modes = [["popular", "Popular"], ["trending", "Trending"], ["top", "Top rated"], ["recent", "Recently released"], ["upcoming", "Upcoming"]];
const languages = [["en", "English"], ["hi", "Hindi"], ["ta", "Tamil"], ["te", "Telugu"], ["ml", "Malayalam"], ["ko", "Korean"], ["ja", "Japanese"], ["es", "Spanish"], ["fr", "French"], ["zh", "Chinese"]];
const countries = [["IN", "India"], ["US", "United States"], ["KR", "South Korea"], ["JP", "Japan"], ["GB", "United Kingdom"], ["FR", "France"], ["CN", "China"]];
const number = (value: unknown, min: number, max: number) => typeof value === "string" && /^\d+$/.test(value) && +value >= min && +value <= max ? +value : undefined;

export async function Catalog({ searchParams, category }: { searchParams: Promise<Record<string, string | undefined>>; category?: MediaCategory }) {
  const [params, settings, owner] = await Promise.all([searchParams, profile(), identity()]);
  const selected = category || parseCategory(params.type) || (params.mode === "anime" ? "anime" : params.mode === "airing" ? "tv" : "movie");
  const type = selected === "anime" ? params.format === "movie" ? "movie" : "tv" : selected;
  const options = [...modes, ...(type === "tv" ? [["airing", "Airing now"]] : []), ...(selected === "anime" ? [["seasonal", "This season"]] : [])];
  const mode = options.find(([key]) => key === params.mode)?.[0] ?? "popular";
  const genre = number(params.genre, 1, 99999);
  const year = number(params.year, 1870, 2100);
  const rating = number(params.rating, 1, 10);
  const language = selected === "anime" ? undefined : languages.some(([key]) => key === params.language) ? params.language : undefined;
  const country = countries.some(([key]) => key === params.country) ? params.country : undefined;
  const sort = ["date.desc", "vote_average.desc", "title.asc"].includes(params.sort || "") ? params.sort : undefined;
  const page = number(params.page, 1, 500) || 1;
  const hideWatched = !!owner.userId && params.hide === "1";
  const path = category ? "/browse/" + category : "/discover";
  const url = (changes: Record<string, string>) => path + "?" + new URLSearchParams({
    ...(category ? {} : { type: selected }), mode, ...(selected === "anime" ? { format: type } : {}),
    ...(genre ? { genre: String(genre) } : {}), ...(year ? { year: String(year) } : {}), ...(rating ? { rating: String(rating) } : {}),
    ...(language ? { language } : {}), ...(country ? { country } : {}), ...(sort ? { sort } : {}), ...(hideWatched ? { hide: "1" } : {}), ...changes,
  }).toString();
  if (params.mode === "airing" && type === "movie") redirect(url({ ...(page > 1 ? { page: String(page) } : {}) }));
  const response = await getDiscovery({ type, mode, category: selected, genre, year, rating, language, country, region: settings?.region, sort, page }).catch(() => null);
  const result = response ?? { items: [], pages: 0, live: true };
  let items = result.items;
  let hideError = false;
  if (hideWatched && items.length && owner.db && owner.userId) {
    const { data, error } = await owner.db.from("library").select("media_type,tmdb_id").eq("user_id", owner.userId).eq("status", "completed")
      .eq("media_type", type).in("tmdb_id", items.map(item => item.id));
    const hidden = new Set((data || []).map(item => mediaKey({ type: item.media_type, id: item.tmdb_id })));
    items = items.filter(item => !hidden.has(mediaKey(item)));
    hideError = !!error;
  }
  const label = mediaCategories.find(item => item.key === selected)?.label;
  return <div className="page-stack archive-catalog-page">
    <header className="page-heading archive-intro"><h1>{category ? label : "Discover"}</h1>
      {category && <div className="action-row"><Link className="secondary-button" href={"/library?type=" + selected}>In my library <ArrowUpRight size={15} /></Link><Link className="secondary-button" href={"/watchlist?type=" + selected}>Watchlist <ArrowUpRight size={15} /></Link></div>}
    </header>
    {!category && <CategoryNav value={selected} href={key => "/discover?type=" + key} />}
    <nav className="filter-tabs" aria-label="Discovery categories">{options.map(([key, label]) => <Link href={url({ mode: key })} key={key} aria-current={mode === key ? "page" : undefined}>{label}</Link>)}</nav>
    {selected === "anime" && <nav className="archive-tabs" aria-label="Anime format"><Link href={url({ format: "tv" })} aria-current={type === "tv" ? "page" : undefined}>Anime series</Link><Link href={url({ format: "movie", mode: mode === "airing" ? "popular" : mode })} aria-current={type === "movie" ? "page" : undefined}>Anime films</Link></nav>}
    <details className="archive-filters">
      <summary>Filters{[genre, year, rating, language, country, sort, hideWatched].filter(Boolean).length ? " · " + [genre, year, rating, language, country, sort, hideWatched].filter(Boolean).length + " active" : ""}</summary>
      <Form action={path} className="filter-form" key={url({})}>
        {!category && <input type="hidden" name="type" value={selected} />}
        <input type="hidden" name="mode" value={mode} />
        {selected === "anime" && <input type="hidden" name="format" value={type} />}
        <label>Genre<select name="genre" defaultValue={genre || ""}><option value="">Any genre</option>{Object.entries(genres).sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Release year<input type="number" name="year" placeholder="Any year" min={1870} max={2100} defaultValue={year} /></label>
        {selected !== "anime" && <label>Language<select name="language" defaultValue={language || ""}><option value="">Any language</option>{languages.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>}
        <label>Country<select name="country" defaultValue={country || ""}><option value="">Any country</option>{countries.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Rating<select name="rating" defaultValue={rating || ""}><option value="">Any rating</option>{[5, 6, 7, 8, 9].map(value => <option value={value} key={value}>{value} and up</option>)}</select></label>
        <label>Sort<select name="sort" defaultValue={sort || ""}><option value="">Default order</option><option value="date.desc">Release date</option><option value="vote_average.desc">Highest rated</option><option value="title.asc">Title</option></select></label>
        {owner.userId && <label className="checkbox-label"><input type="checkbox" name="hide" value="1" defaultChecked={hideWatched} />Hide watched</label>}
        <button className="primary-button">Apply filters</button>
        <Link className="quiet-button" href={path + (category ? "" : "?type=" + selected)}>Reset filters</Link>
      </Form>
    </details>
    {!result.live && <p className="subtle-notice">Showing a curated selection while live discovery is unavailable.</p>}
    {hideError && <p className="form-error">Could not check which titles you watched.</p>}
    {!response ? <div className="empty-state"><Compass size={30} /><h2>Discovery is unavailable</h2><p>TMDB could not respond. Try again shortly.</p><a className="secondary-button" href={url({ page: String(page) })}>Try again</a></div> :
      items.length ? <PosterGrid items={items} /> : <div className="empty-state"><Compass size={30} /><h2>No eligible titles on this page</h2><p>{result.pages > 1 ? "Browse another page or adjust your filters." : "Try adjusting your filters."}</p></div>}
    {result.pages > 1 && <nav className="pagination" aria-label="Discovery pages">{page > 1 && <Link className="secondary-button" href={url({ page: String(page - 1) })}>Previous</Link>}<span>Page {page} of {result.pages}</span>{page < result.pages && <Link className="secondary-button" href={url({ page: String(page + 1) })}>Next</Link>}</nav>}
  </div>;
}
