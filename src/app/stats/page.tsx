import Form from "next/form";
import Link from "next/link";
import { Activity, Clapperboard, Clock3, Tv } from "lucide-react";
import { ActivityChart, type ChartPoint } from "@/components/charts";
import { requireIdentity } from "@/lib/private";
import { formatRuntime, genres, parseCategory } from "@/lib/media";
import { CategoryNav } from "@/components/category-nav";

export const metadata = { title: "Statistics" };
type Metrics = {
  movies: number; series: number; seriesWatched: number; episodes: number; minutes: number; known: number; total: number; undated: number; rewatches: number;
  months: ChartPoint[]; years: ChartPoint[]; ratings: ChartPoint[]; genres: ChartPoint[]; actors: ChartPoint[]; directors: ChartPoint[]; formats: ChartPoint[];
};

function Ranked({ title, items }: { title: string; items: ChartPoint[] }) {
  return <section className="panel content-section"><h2>{title}</h2>{items.length ? <dl className="chart-values">{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.count}</dd></div>)}</dl> : <p>No data available.</p>}</section>;
}

export default async function Statistics({ searchParams }: { searchParams: Promise<{ year?: string; type?: string }> }) {
  const [{ db }, params] = await Promise.all([requireIdentity("/stats"), searchParams]);
  const year = typeof params.year === "string" && /^\d{4}$/.test(params.year) ? Number(params.year) : null;
  const category = parseCategory(params.type);
  const { data, error } = await db.rpc("archive_statistics", { p_year: year, p_category: category || null });
  if (error || !data) throw new Error("Could not load statistics.");
  const metrics = data as Metrics;
  const summaries = [
    { value: metrics.movies, label: "Movies watched", Icon: Clapperboard },
    { value: metrics.seriesWatched, label: "Series watched", Icon: Tv },
    { value: metrics.episodes, label: "Episodes tracked", Icon: Activity },
    { value: formatRuntime(metrics.minutes), label: "Known watch time", Icon: Clock3 },
  ];
  return <div className="page-stack">
    <header className="page-heading"><h1>Viewing statistics</h1><p>Based on your recorded viewings and library.</p></header>
    <CategoryNav all value={category} href={key => "/stats?" + new URLSearchParams({ year: year ? String(year) : "", type: key }).toString()} />
    {!!metrics.years.length && <Form action="/stats" className="inline-form"><input type="hidden" name="type" value={category} /><label>Activity year<select name="year" defaultValue={year || ""}><option value="">All years</option>{metrics.years.map(item => <option value={item.label} key={item.label}>{item.label}</option>)}</select></label><button className="secondary-button">Apply</button></Form>}
    <div className="stat-grid">{summaries.map(({ value, label, Icon }) => <section className="panel stat-tile" key={label}><Icon size={20} /><p>{label}</p><strong>{typeof value === "number" ? value.toLocaleString() : value}</strong></section>)}</div>
    <p className="subtle-notice">{metrics.series} series marked complete across all years · {metrics.rewatches} recorded rewatches in this period{metrics.undated > 0 ? " · " + metrics.undated + " completed titles have no recorded viewing date. Those titles count in the all-time library and have no diary dates or known watch time." : ""}</p>
    {!metrics.total && !metrics.movies && !metrics.seriesWatched ? <div className="empty-state"><Activity size={27} /><h2>Start tracking to see your activity</h2><Link href="/discover" className="primary-button">Find a title</Link></div> :
      <>
        <p className="subtle-notice">Known watch time includes {metrics.known} of {metrics.total} diary entries. Rewatches count when their runtimes are known.</p>
        <div className="chart-grid">
          {!!metrics.months.length && <ActivityChart title="Monthly activity" data={metrics.months} summary={year ? String(year) : "Up to 36 months with recorded activity"} />}
          {!!metrics.years.length && <ActivityChart title="Viewings by year" data={[...metrics.years].reverse()} />}
          {!!metrics.ratings.length && <ActivityChart title="Personal ratings across all years" data={metrics.ratings} />}
          {!!metrics.formats.length && <ActivityChart title="Diary entries by category" data={metrics.formats} />}
          <Ranked title="Most-watched genres" items={metrics.genres.map(item => ({ ...item, label: genres[Number(item.label)] || item.label }))} />
          <Ranked title="Most-watched actors" items={metrics.actors} />
          <Ranked title="Most-watched directors and creators" items={metrics.directors} />
        </div>
      </>}
  </div>;
}
