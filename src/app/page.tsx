import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, ArrowUpRight, Film, Sparkles, Star, Tv } from "lucide-react";
import { Artwork } from "@/components/artwork";
import { Poster } from "@/components/poster";
import { Featured } from "@/components/featured";
import { Shelf } from "@/components/shelf";
import { curated, featured } from "@/lib/curated";
import { categoryOf, categoryLabel, isReleased, mediaHref, mediaKey, today, type Title } from "@/lib/media";
import { getDetail, getDiscovery, getSeason } from "@/lib/tmdb";
import { identity } from "@/lib/supabase";
import type { LibraryEntry, WatchEvent } from "@/lib/private";

export default async function Home() {
  const { userId } = await identity();
  return <div className="archive-home">
    {userId ? <>
      <header className="archive-intro"><h1>Your viewing archive</h1><Link className="text-link" href="/library">Open library <ArrowRight size={18} /></Link></header>
      <Suspense fallback={<p className="subtle-notice" role="status">Opening your archive…</p>}><PersonalIndex /></Suspense>
    </> : <>
      <Featured items={featured} signedIn={false} saved={[]} ratings={featured.map(item =>
        <Suspense key={mediaKey(item)} fallback={null}><FeatureRating item={item} /></Suspense>)} />
      <Suspense fallback={<p className="subtle-notice" role="status">Loading the catalog…</p>}><PublicShelves /></Suspense>
    </>}
    <section className="archive-index-section">
      <h2>Find your next favorite</h2>
      <nav className="home-categories" aria-label="Media destinations">
        {homeCategories.map(({ category, Icon, label }) => <Link key={category} href={"/browse/" + category} data-category={category}>
          <span className="category-art" aria-hidden="true">{curated.filter(title => categoryOf(title) === category).slice(0, 2).map(title =>
            <Artwork key={mediaKey(title)} path={title.poster} sizes="110px" />)}</span>
          <span className="category-name"><Icon size={22} />{label}</span><ArrowUpRight className="category-arrow" size={19} />
        </Link>)}
      </nav>
    </section>
  </div>;
}

const homeCategories = [
  { category: "movie", label: "Movies", heading: "Trending movies", type: "movie", mode: "trending", Icon: Film },
  { category: "tv", label: "TV Series", heading: "Trending series", type: "tv", mode: "trending", Icon: Tv },
  { category: "anime", label: "Anime", heading: "Anime", type: "tv", mode: "popular", Icon: Sparkles },
] as const;

async function FeatureRating({ item }: { item: Title }) {
  const detail = await getDetail(item.type, item.id).catch(() => null);
  return detail?.score == null ? null : <span aria-label={"TMDB rating " + detail.score.toFixed(1) + " out of 10"}><Star size={14} aria-hidden /> {detail.score.toFixed(1)}</span>;
}

async function PublicShelves() {
  const shelves = await Promise.all(homeCategories.map(async ({ category, heading, type, mode }) => {
    const result = await getDiscovery({ category, type, mode }).catch(() => null);
    const live = result?.live && result.items.length > 0;
    const items = live ? result.items : curated.filter(title => categoryOf(title) === category);
    const description = live ? undefined : result ? "From the starter catalog" : "TMDB is unavailable. Showing the starter catalog.";
    return { category, heading, items, description };
  }));
  return <div className="home-shelves">{shelves.map(({ category, heading, items, description }) =>
    <Shelf key={category} title={heading} category={category} description={description} href={"/browse/" + category}>
      {items.slice(0, 10).map(title => <Poster title={title} key={mediaKey(title)} />)}
    </Shelf>)}</div>;
}

function TitleIndex({ heading, href, titles }: { heading: string; href: string; titles: Title[] }) {
  if (!titles.length) return null;
  return <section className="archive-index-section">
    <div className="section-heading"><h2>{heading}</h2><Link className="text-link" href={href}>View more <ArrowRight size={16} /></Link></div>
    <div className="archive-title-strip">{titles.map(title => <Poster title={title} key={mediaKey(title)} />)}</div>
  </section>;
}

async function PersonalIndex() {
  const { db, userId } = await identity();
  if (!db || !userId) return null;
  const owner = () => db.from("library").select("*").eq("user_id", userId);
  const [watching, recent, upcoming, favorites, collections, recommendationSeed, completedSeries] = await Promise.all([
    owner().eq("media_type", "tv").eq("status", "watching").order("last_watched_at", { ascending: false, nullsFirst: false }).limit(4),
    db.from("watch_events").select("media").eq("user_id", userId).order("watched_at", { ascending: false }).limit(24),
    owner().or("watchlisted.eq.true,and(watchlisted.is.null,status.eq.watchlist)").gte("release_date", today()).order("release_date").limit(5),
    owner().eq("favorite", true).order("created_at", { ascending: false }).limit(5),
    db.from("collections").select("id,name").eq("user_id", userId).order("created_at", { ascending: false }).limit(6),
    owner().eq("status", "completed").order("rating", { ascending: false, nullsFirst: false }).order("last_watched_at", { ascending: false, nullsFirst: false }).order("title").limit(1).maybeSingle(),
    owner().eq("media_type", "tv").eq("status", "completed").not("last_watched_at", "is", null).order("last_watched_at", { ascending: false }).limit(4),
  ]);
  const ongoing = (watching.data || []) as LibraryEntry[];
  const viewed = [...new Map(((recent.data || []) as Pick<WatchEvent,"media">[]).map(event => [mediaKey(event.media), event.media])).values()].slice(0, 5);
  const seed = viewed[0] ?? (recommendationSeed.data as LibraryEntry | null)?.media;
  const [nextEpisodes, recommendations, newEpisodes] = await Promise.all([Promise.all(ongoing.map(async entry => {
    const result = await db.from("episode_progress").select("season_number,episode_number").eq("user_id", userId).eq("tmdb_id", entry.tmdb_id)
      .gt("season_number", 0).order("season_number", { ascending: false }).order("episode_number", { ascending: false }).limit(1);
    const latest = result.data?.[0];
    if (!latest) return null;
    const detail = await getDetail("tv", entry.tmdb_id).catch(() => null);
    const season = detail?.seasons.find(item => item.number === latest.season_number);
    const following = detail?.seasons.find(item => item.number > latest.season_number);
    const nextSeason = season && latest.episode_number < season.episodes ? season.number : following?.number;
    if (nextSeason === undefined) return null;
    return (await getSeason(entry.tmdb_id, nextSeason).catch(() => [])).find(item => (nextSeason !== latest.season_number || item.number > latest.episode_number) && item.date && item.date <= today()) ?? null;
  })), seed ? getDetail(seed.type, seed.id).then(detail => detail?.recommendations.filter(title => categoryOf(title) === categoryOf(seed)).slice(0, 5) || []).catch(() => []) : [],
  Promise.all(((completedSeries.data || []) as LibraryEntry[]).map(async entry => {
    const previousDate = entry.last_watched_at?.slice(0, 10);
    if (!previousDate) return null;
    const detail = await getDetail("tv", entry.tmdb_id).catch(() => null);
    if (!detail || !["Returning Series", "In Production"].includes(detail.status)) return null;
    const latest = detail.seasons.filter(season => season.number > 0).at(-1);
    if (!latest) return null;
    const [season, progress] = await Promise.all([
      getSeason(entry.tmdb_id, latest.number).catch(() => []),
      db.from("episode_progress").select("episode_number").eq("user_id", userId).eq("tmdb_id", entry.tmdb_id).eq("season_number", latest.number),
    ]);
    if (progress.error) return null;
    const watched = new Set(progress.data.map(item => item.episode_number));
    const next = season.find(episode => isReleased(episode) && !watched.has(episode.number) && !!episode.date && episode.date > previousDate);
    return next ? { entry, next } : null;
  }))]);
  const returning = newEpisodes.filter(item => item !== null);
  const releaseQueue = (upcoming.data || []) as LibraryEntry[];
  return <>
    {[watching, recent, upcoming, favorites, collections].some(result => result.error) && <p className="form-error">Some parts of your archive are temporarily unavailable.</p>}
    {ongoing.length > 0 && <section className="archive-index-section">
      <div className="section-heading"><h2>Continue watching</h2><Link className="text-link" href="/library?status=watching">Watching <ArrowRight size={16} /></Link></div>
      <div className="resume-list">{ongoing.map(({ media, anime_override }, index) => {
        const next = nextEpisodes[index];
        return <Link href={mediaHref(media) + (next ? "?season=" + next.season + "#episodes" : "#episodes")} key={mediaKey(media)}>
          <Artwork path={media.backdrop} kind="still" /><span><small>{categoryLabel(categoryOf(media, anime_override))}</small><strong>{media.title}</strong>{next && <small>After your latest log · S{next.season} E{next.number}</small>}</span><ArrowUpRight size={18} />
        </Link>;
      })}</div>
    </section>}
    {!!returning.length && <section className="archive-index-section">
      <h2>New episodes since you last watched</h2>
      <div className="resume-list">{returning.map(({ entry, next }) => <Link href={mediaHref(entry.media) + "?season=" + next.season + "#episodes"} key={mediaKey(entry.media)}>
        <Artwork path={entry.media.backdrop} kind="still" /><span><small>{categoryLabel(categoryOf(entry.media, entry.anime_override))}</small><strong>{entry.media.title}</strong><small>S{next.season} E{next.number} · {next.name}</small></span><ArrowUpRight size={18} />
      </Link>)}</div>
    </section>}
    <TitleIndex heading="Recently watched" href="/diary" titles={viewed} />
    {!!releaseQueue.length && <section className="archive-index-section">
      <div className="section-heading"><h2>Upcoming on your watchlist</h2><Link className="text-link" href="/watchlist?calendar=1">Release calendar <ArrowRight size={16} /></Link></div>
      <ol className="release-agenda">{releaseQueue.map(({ media }) => <li key={mediaKey(media)}><Link href={mediaHref(media)}>
        <Artwork path={media.poster} sizes="42px" /><span><strong>{media.title}</strong><small>{categoryLabel(categoryOf(media))}</small></span><time dateTime={media.date}>{media.date}</time><ArrowUpRight size={17} />
      </Link></li>)}</ol>
    </section>}
    <TitleIndex heading="Favorites" href="/library?favorite=1" titles={((favorites.data || []) as LibraryEntry[]).map(item => item.media)} />
    {seed && <TitleIndex heading={"Related to " + seed.title} href={mediaHref(seed) + "#related"} titles={recommendations} />}
    {!!collections.data?.length && <section className="archive-index-section"><h2>Your collections</h2><div className="home-index">{collections.data.map(collection => <Link key={collection.id} href={"/collections/" + collection.id}>{collection.name}<ArrowUpRight size={17} /></Link>)}</div></section>}
    <div className="action-row"><Link className="secondary-button" href="/watchlist">Watchlist</Link><Link className="secondary-button" href="/diary">Diary</Link><Link className="secondary-button" href="/library?favorite=1">Favorites</Link><Link className="secondary-button" href="/discover">Discover titles</Link></div>
  </>;
}
