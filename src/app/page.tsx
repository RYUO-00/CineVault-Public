import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, Bookmark, Compass, Film } from "lucide-react";
import { Featured } from "@/components/featured";
import { Shelf } from "@/components/shelf";
import { Poster } from "@/components/poster";
import { curated, featured } from "@/lib/curated";
import { isAnime, isReleased, mediaKey, today } from "@/lib/media";
import { getDetail, getDiscovery, getSeason, liveCatalog } from "@/lib/tmdb";
import { identity } from "@/lib/supabase";
import type { LibraryEntry } from "@/lib/private";

export default async function Home() {
  const { db, userId } = await identity();
  const { data: saved } = db && userId ? await db.from("library").select("media_type,tmdb_id").eq("user_id", userId)
    .eq("status", "watchlist").in("tmdb_id", featured.map(title => title.id)) : { data: [] };
  return <div className="home-layout">
    <Featured items={featured} signedIn={!!userId} saved={(saved || []).map(item => mediaKey({ type: item.media_type, id: item.tmdb_id }))} />
    <Suspense fallback={<section className="shelf" aria-label="Loading discovery shelves">
      <div className="section-heading"><h2>Discover movies and series</h2></div>
      <div className="poster-shelf">{Array.from({ length: 6 }, (_, index) => <div className="loading-poster" key={index} />)}</div>
    </section>}>
      <HomeShelves />
    </Suspense>
  </div>;
}

async function HomeShelves() {
  const { db, userId } = await identity();
  const live = liveCatalog();
  const [movie, tv, personal, recent, collections] = await Promise.all([
    live ? getDiscovery({ type: "movie", mode: "trending" }).catch(() => null) : null,
    live ? getDiscovery({ type: "tv", mode: "trending" }).catch(() => null) : null,
    db && userId ? db.from("library").select("*").eq("user_id", userId).in("status", ["watching", "watchlist", "completed"]).order("last_watched_at", { ascending: false, nullsFirst: false }).limit(60) : null,
    db && userId ? db.from("watch_events").select("media").eq("user_id", userId).order("watched_at", { ascending: false }).limit(24) : null,
    db && userId ? db.from("collections").select("id,name").eq("user_id", userId).order("created_at", { ascending: false }).limit(6) : null,
  ]);
  const library = (personal?.data || []) as LibraryEntry[];
  const watching = library.filter(item => item.status === "watching");
  const renewed = db && userId && live ? await Promise.all(library.filter(item => item.status === "completed" && item.media.type === "tv").slice(0, 5).map(async item => {
    try {
      const detail = await getDetail("tv", item.tmdb_id);
      const latest = detail?.seasons.filter(season => season.number > 0).at(-1);
      if (!latest || !detail || !["Returning Series", "In Production"].includes(detail.status)) return null;
      const [episodes, progress] = await Promise.all([
        getSeason(item.tmdb_id, latest.number),
        db.from("episode_progress").select("episode_number").eq("user_id", userId).eq("tmdb_id", item.tmdb_id).eq("season_number", latest.number),
      ]);
      const watched = new Set(progress.data?.map(episode => episode.episode_number));
      return !progress.error && episodes.some(episode => isReleased(episode) && !watched.has(episode.number)) ? item : null;
    } catch { return null; }
  })) : [];
  const continuing = [...watching, ...renewed.filter((item): item is LibraryEntry => item !== null)];
  const watchlist = library.filter(item => item.status === "watchlist" && item.media.date >= today());
  const viewed = [...new Map((recent?.data || []).map(item => [mediaKey(item.media), item.media])).values()].slice(0, 12);
  const base = viewed[0] || library.find(item => item.status === "completed")?.media;
  const recommended = base && live ? await getDetail(base.type, base.id).then(detail => detail?.recommendations || []).catch(() => []) : [];
  const movieShelf = (movie?.items || curated.filter(item => item.type === "movie")).slice(0, 8);
  const tvShelf = (tv?.items || curated.filter(item => item.type === "tv")).slice(0, 8);
  return <>
    {continuing.length > 0 && <Shelf title="Continue tracking" href="/library?type=tv">{continuing.map(({ media }) => <Poster key={mediaKey(media)} title={media} />)}</Shelf>}
    {viewed.length > 0 && <Shelf title="Recently watched" href="/diary">{viewed.map(title => <Poster key={mediaKey(title)} title={title} />)}</Shelf>}
    <Shelf title={movie ? "Trending movies" : "The movie shelf"} description={movie ? "What movie fans are watching this week" : "A selection of films to explore"} href={"/discover?type=movie&mode=" + (movie ? "trending" : "popular")}>
      {movieShelf.map(title => <Poster key={mediaKey(title)} title={title} />)}
    </Shelf>
    <Shelf title={tv ? "Trending series" : "Series worth starting"} href={"/discover?type=tv&mode=" + (tv ? "trending" : "popular")}>
      {tvShelf.map(title => <Poster key={mediaKey(title)} title={title} />)}
    </Shelf>
    {watchlist.length > 0 && <Shelf title="Upcoming on your watchlist" href="/watchlist">{watchlist.map(({ media }) => <Poster key={mediaKey(media)} title={media} />)}</Shelf>}
    {recommended.length > 0 && <Shelf title={"Because you watched " + base.title}>{recommended.map(title => <Poster key={mediaKey(title)} title={title} />)}</Shelf>}
    {!movie && <Shelf title="Animation from Japan" href="/discover?mode=anime">{curated.filter(isAnime).map(title => <Poster key={mediaKey(title)} title={title} />)}</Shelf>}
    {collections?.data?.length ? <section className="page-stack"><div className="section-heading"><h2>Your collections</h2></div><div className="quick-links">{collections.data.map(collection => <Link key={collection.id} href={"/collections/" + collection.id}><Bookmark size={18} />{collection.name}<ArrowUpRight size={16} /></Link>)}</div></section> :
      <div className="quick-links home-quick">
        <Link href="/discover"><Compass size={21} /><span>Explore the catalog</span><ArrowUpRight size={16} /></Link>
        <Link href={userId ? "/library" : "/account?mode=signup"}><Film size={21} /><span>{userId ? "Open your library" : "Start your library"}</span><ArrowUpRight size={16} /></Link>
      </div>}
  </>;
}
