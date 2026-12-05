import Link from "next/link";
import Form from "next/form";
import { notFound } from "next/navigation";
import { Clapperboard, Play, Star } from "lucide-react";
import { Artwork } from "@/components/artwork";
import { ArtworkTint } from "@/components/artwork-tint";
import { Episodes } from "@/components/episodes";
import { Tracking } from "@/components/tracking";
import { Poster } from "@/components/poster";
import { Shelf } from "@/components/shelf";
import { categoryLabel, categoryOf, formatRuntime, genres, mediaHref, mediaKey, yearOf, type Detail } from "@/lib/media";
import { getDetail, getSeason, liveCatalog } from "@/lib/tmdb";
import { identity } from "@/lib/supabase";
import { titleState } from "@/lib/private";
import { YourWatches } from "@/components/your-watches";
import { Suspense } from "react";

type Props = { params: Promise<{ type: string; id: string }>; searchParams: Promise<{ season?: string }> };
async function route(params: Props["params"]) {
  const { type, id: raw } = await params;
  if ((type !== "movie" && type !== "tv") || !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) notFound();
  return { type, id: Number(raw) } as const;
}

async function EpisodeSection({ detail, state, season, signedIn }: {
  detail: Detail; state: Awaited<ReturnType<typeof titleState>>; season?: string; signedIn: boolean;
}) {
  const watchedBySeason = new Map<number, number>();
  for (const episode of state.progress) watchedBySeason.set(episode.season_number, (watchedBySeason.get(episode.season_number) || 0) + 1);
  const number = detail.seasons.find(item => String(item.number) === season)?.number ??
    detail.seasons.find(item => item.number > 0 && (watchedBySeason.get(item.number) || 0) < item.episodes)?.number ??
    detail.seasons.find(item => item.number > 0)?.number ?? detail.seasons[0]?.number;
  const episodes = number === undefined ? [] : await getSeason(detail.id, number).catch(() => null);
  const href = mediaHref(detail);
  const seen = state.progress.filter(item => item.season_number !== 0).length;
  return <section className="content-section" id="episodes">
    {state.entry?.status === "completed" && !state.progress.length && <p className="subtle-notice">This title is marked complete. Episode progress is unknown. Check off episodes here when you know what you watched.</p>}
    {detail.nextEpisode && <p className="subtle-notice">Next scheduled episode · S{detail.nextEpisode.season} E{detail.nextEpisode.number} · <time dateTime={detail.nextEpisode.date}>{detail.nextEpisode.date}</time></p>}
    <div className="section-heading"><div><h2>Episodes</h2>{detail.episodeCount > 0 && <p>{detail.seasons.filter(item => item.number > 0).length} seasons / {detail.episodeCount} episodes{signedIn ? " / " + seen + " watched" : ""}</p>}</div>
      {detail.seasons.length > 0 && <Form action={href + "#episodes"} className="inline-form"><label>Season<select name="season" key={number} defaultValue={number}>{detail.seasons.map(item => <option key={item.number} value={item.number}>{item.name}{signedIn ? " · " + (watchedBySeason.get(item.number) || 0) + "/" + item.episodes + " watched" : ""}</option>)}</select></label><button className="secondary-button">Go</button></Form>}
    </div>
    {episodes === null ? <div className="panel"><p>Could not load this season.</p><a className="text-link" href={href + "?season=" + number + "#episodes"}>Try again</a></div> :
      number !== undefined ? <Episodes key={number + ":" + !!state.entry?.spoiler} id={detail.id} title={detail.title} season={number} episodes={episodes} tracked={state.progress.filter(item => item.season_number === number).map(item => item.episode_number)} signedIn={signedIn} spoiler={!!state.entry?.spoiler} /> :
        <p className="muted">Season metadata is currently unavailable.</p>}
  </section>;
}

export async function generateMetadata({ params }: Props) {
  const { type, id } = await route(params);
  const detail = await getDetail(type, id).catch(() => null);
  const title = detail?.title ?? "Title details";
  const description = detail?.overview || undefined;
  return { title, description, openGraph: { title, description }, twitter: { card: "summary_large_image", title, description } };
}

export default async function TitlePage({ params, searchParams }: Props) {
  const { type, id } = await route(params);
  const [{ season }, detail, { userId }, state] = await Promise.all([searchParams, getDetail(type, id), identity(), titleState(type, id)]);
  if (!detail) notFound();
  const category = categoryOf(detail, state.entry?.anime_override);
  const href = mediaHref(detail);
  const entry = state.entry;
  return <div className={"page-stack archive-detail archive-detail-" + category}>
    <ArtworkTint path={detail.backdrop} />
    <section className="detail-hero">
      <Artwork kind="backdrop" path={detail.backdrop} eager className="detail-backdrop" />
      <div className="detail-shade" />
      <div className="detail-header">
        <Artwork path={detail.poster} className="detail-poster" />
        <div className="detail-copy">
          <span className="feature-label"><Clapperboard size={15} />{categoryLabel(category)}{category === "anime" && (type === "movie" ? " film" : " series")}</span>
          <h1>{detail.title}</h1>
          {detail.originalTitle !== detail.title && <p className="muted">{detail.originalTitle}</p>}
          <div className="hero-meta">
            {yearOf(detail.date) && <span>{yearOf(detail.date)}</span>}
            {detail.runtime && <span>{formatRuntime(detail.runtime)}</span>}
            {detail.status && <span>{detail.status}</span>}
            {detail.score && <span><Star size={14} />{detail.score.toFixed(1)} TMDB rating</span>}
            {state.entry?.rating != null && <span>Your rating {state.entry.rating}/10</span>}
          </div>
          {detail.genres.length > 0 && <div className="genre-links">{detail.genres.map(id => genres[id] && <Link key={id} href={"/browse/" + category + "?genre=" + id}>{genres[id]}</Link>)}</div>}
          {detail.overview && <p className="detail-overview">{detail.overview}</p>}
          <div className="action-row"><Link href={type === "movie" ? "#tracking" : "#episodes"} className="primary-button">{type === "movie" ? "Track film" : "Go to episodes"}</Link>
            {detail.trailer && <a className="secondary-button" href={"https://www.youtube.com/watch?v=" + detail.trailer} target="_blank" rel="noreferrer"><Play size={16} />Watch trailer</a>}</div>
        </div>
      </div>
    </section>
    {userId ? <Tracking key={type + ":" + id} title={{ id, type, title: detail.title }} entry={entry && {
      status: entry.status, watchlisted: entry.watchlisted, favorite: entry.favorite, rating: entry.rating, notes: entry.notes,
      spoiler: entry.spoiler, priority: entry.priority, anime_override: entry.anime_override,
    }} collections={state.collections.map(({ id, name }) => ({ id, name }))} membership={state.membership} /> :
      <section className="panel content-section" id="tracking"><h2>Make it part of your library</h2><p>Sign in to track viewing, add a rating or save to your watchlist.</p><div><Link href={"/account?next=" + encodeURIComponent(href + "#tracking")} className="primary-button">Sign in to track</Link></div></section>}
    {type === "tv" && <Suspense fallback={<section id="episodes" className="content-section" aria-busy="true"><div className="skeleton-line" /><div className="panel skeleton-panel" /></section>}>
      <EpisodeSection detail={detail} state={state} season={season} signedIn={!!userId} />
    </Suspense>}
    {userId && <Suspense fallback={null}><YourWatches type={type} id={id} /></Suspense>}
    {(detail.date || detail.director.length > 0 || detail.companies.length > 0) && <section className="detail-facts panel">
      <h2>Title information</h2>
      <dl>
        {detail.date && <div><dt>{type === "movie" ? "Release date" : "First aired"}</dt><dd>{detail.date}</dd></div>}
        {detail.director.length > 0 && <div><dt>{type === "movie" ? "Directed by" : "Created by"}</dt><dd>{detail.director.join(", ")}</dd></div>}
        {detail.companies.length > 0 && <div><dt>Production</dt><dd>{detail.companies.join(", ")}</dd></div>}
        {detail.language && <div><dt>Original language</dt><dd>{new Intl.DisplayNames(["en"], { type: "language" }).of(detail.language)}</dd></div>}
      </dl>
    </section>}
    {detail.cast.length > 0 && <section className="content-section"><h2>Cast</h2><div className="cast-shelf">{detail.cast.map(person => <div className="cast-card" key={person.id}><Artwork kind="person" path={person.photo} /><strong>{person.name}</strong><small>{person.character}</small></div>)}</div></section>}
    <div className="page-stack" id="related">
      {detail.recommendations.length > 0 && <Shelf title="You may also like">{detail.recommendations.map(title => <Poster key={mediaKey(title)} title={title} />)}</Shelf>}
      {detail.related.length > 0 && <Shelf title="Related titles">{detail.related.map(title => <Poster key={mediaKey(title)} title={title} />)}</Shelf>}
    </div>
    {!liveCatalog() && <p className="subtle-notice">Showing available catalog information. Live TMDB details are unavailable.</p>}
  </div>;
}
