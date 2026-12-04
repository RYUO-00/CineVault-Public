import Link from "next/link";
import Form from "next/form";
import { Compass, SlidersHorizontal } from "lucide-react";
import { PosterGrid } from "@/components/poster";
import { getDiscovery } from "@/lib/tmdb";
import { genres, type MediaType } from "@/lib/media";
import { profile } from "@/lib/supabase";

export const metadata = { title: "Discover" };
const categories = [["trending", "Trending"], ["popular", "Popular"], ["top", "Top rated"], ["upcoming", "Upcoming"], ["airing", "Airing now"], ["anime", "Anime"]];
const languages = [["en", "English"], ["hi", "Hindi"], ["ta", "Tamil"], ["te", "Telugu"], ["ml", "Malayalam"], ["ko", "Korean"], ["ja", "Japanese"], ["es", "Spanish"], ["fr", "French"], ["zh", "Chinese"], ["de", "German"], ["it", "Italian"]];
export default async function DiscoverPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [params, settings] = await Promise.all([searchParams, profile()]);
  const mode = categories.some(([value]) => value === params.mode) ? params.mode! : "popular";
  const type: MediaType = mode === "airing" ? "tv" : mode === "upcoming" ? "movie" : params.type === "tv" ? "tv" : "movie";
  const number = (value: string | undefined, min: number, max: number) => value && /^\d+$/.test(value) && +value >= min && +value <= max ? +value : undefined;
  const genre = number(params.genre, 1, 99999);
  const year = number(params.year, 1870, 2100);
  const rating = number(params.rating, 1, 10);
  const language = mode === "anime" ? undefined : params.language === undefined ? settings?.language : typeof params.language === "string" && /^[a-z]{2}$/.test(params.language) ? params.language : undefined;
  const sort = ["date.desc", "vote_average.desc", "title.asc"].includes(params.sort || "") ? params.sort : undefined;
  const page = number(params.page, 1, 500) || 1;
  const response = await getDiscovery({ type, mode, genre, year, rating, language, region: settings?.region, sort, page }).catch(() => null);
  const result = response ?? { items: [], pages: 0, live: true };
  const url = (changed: Record<string, string>) => "/discover?" + new URLSearchParams({
    type, mode, ...(genre ? { genre: String(genre) } : {}), ...(year ? { year: String(year) } : {}), ...(rating ? { rating: String(rating) } : {}),
    language: language || "", ...(sort ? { sort } : {}), ...changed,
  }).toString();
  return <div className="page-stack">
    <header className="page-heading"><h1>Discover</h1><p>Find your next movie or TV series.</p></header>
    <nav className="filter-tabs" aria-label="Discovery categories">{categories.map(([key, label]) => <Link href={url({ mode: key })} key={key} aria-current={mode === key ? "page" : undefined}>{label}</Link>)}</nav>
    <Form action="/discover" className="filter-form">
      <input type="hidden" name="mode" value={mode} />
      <span className="filter-icon" aria-hidden><SlidersHorizontal size={19} /></span>
      <label>Type<select name="type" defaultValue={type}><option value="movie">Movies</option><option value="tv">TV series</option></select></label>
      <label>Genre<select name="genre" defaultValue={genre || ""}><option value="">Any genre</option>{Object.entries(genres).sort((a, b) => a[1].localeCompare(b[1])).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Release year<input type="number" name="year" placeholder="Any year" min={1870} max={2100} defaultValue={year} /></label>
      <label>Language<select name="language" defaultValue={language || ""}><option value="">Any language</option>{languages.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <label>Rating<select name="rating" defaultValue={rating || ""}><option value="">Any rating</option>{[5, 6, 7, 8, 9].map(value => <option value={value} key={value}>{value} and up</option>)}</select></label>
      <label>Sort<select name="sort" defaultValue={sort || ""}><option value="">Default order</option><option value="date.desc">Release date</option><option value="vote_average.desc">Highest rated</option><option value="title.asc">Title</option></select></label>
      <button className="primary-button">Apply filters</button>
    </Form>
    {!result.live && <p className="subtle-notice">Showing a curated selection while live discovery is unavailable.</p>}
    {!response ? <div className="empty-state"><Compass size={30} /><h2>Discovery is unavailable</h2><p>TMDB could not respond. Try again shortly.</p><a className="secondary-button" href={url({ page: String(page) })}>Try again</a></div> :
      result.items.length ? <PosterGrid items={result.items} /> : <div className="empty-state"><Compass size={30} /><h2>No titles match these filters</h2><Link href="/discover" className="secondary-button">Reset filters</Link></div>}
    {result.pages > 1 && <nav className="pagination" aria-label="Discovery pages">{page > 1 && <Link className="secondary-button" href={url({ page: String(page - 1) })}>Previous</Link>}<span>Page {page} of {result.pages}</span>{page < result.pages && <Link className="secondary-button" href={url({ page: String(page + 1) })}>Next</Link>}</nav>}
  </div>;
}
