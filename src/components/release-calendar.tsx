import Link from "next/link";
import { mediaHref, mediaKey, today, type MediaCategory } from "@/lib/media";
import { requireIdentity, type LibraryEntry } from "@/lib/private";
import { getDetail } from "@/lib/tmdb";

export async function ReleaseCalendar({ category }: { category: MediaCategory | "" }) {
  const { db, userId } = await requireIdentity("/watchlist");
  const owner = () => {
    const query = db.from("library").select("media,media_type,tmdb_id").eq("user_id", userId);
    return category ? query.eq("archive_category", category) : query;
  };
  const [movies, shows] = await Promise.all([
    owner().eq("media_type", "movie").or("watchlisted.eq.true,and(watchlisted.is.null,status.eq.watchlist)")
      .gte("release_date", today()).order("release_date").limit(50),
    owner().eq("media_type", "tv").or("status.eq.watching,watchlisted.eq.true,and(watchlisted.is.null,status.eq.watchlist)").order("last_watched_at", { ascending: false, nullsFirst: false }).limit(16),
  ]);
  const films = ((movies.data || []) as LibraryEntry[]).map(({ media }) => ({ media, date: media.date, subtitle: "Movie release", href: mediaHref(media) }));
  const episodes = await Promise.all(((shows.data || []) as LibraryEntry[]).map(async ({ media, tmdb_id }) => {
    const next = (await getDetail("tv", tmdb_id).catch(() => null))?.nextEpisode;
    return next && next.date >= today() ? { media, date: next.date, subtitle: "Season " + next.season + " · Episode " + next.number, href: mediaHref(media) + "?season=" + next.season + "#episodes" } : null;
  }));
  const entries = [...films, ...episodes.filter(item => item !== null)].sort((a, b) => a.date.localeCompare(b.date));
  return <section className="content-section">
    <h2>Upcoming releases</h2>
    <p className="muted">TMDB release dates may change by region. Episodes cover up to 16 recently tracked or saved series.</p>
    {(movies.error || shows.error) && <p className="form-error">Part of your release calendar is unavailable.</p>}
    {entries.length ? <ol className="episode-list">{entries.map(item => <li key={mediaKey(item.media)} className="archive-release"><time dateTime={item.date}>{item.date}</time><Link className="text-link" href={item.href}>{item.media.title}</Link><span>{item.subtitle}</span></li>)}</ol> : <p>No upcoming dates are currently known for this selection.</p>}
  </section>;
}
