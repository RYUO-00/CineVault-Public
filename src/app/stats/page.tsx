import Form from "next/form";
import Link from "next/link";
import { Activity, Clapperboard, Clock3, Tv } from "lucide-react";
import { ActivityChart, type ChartPoint } from "@/components/charts";
import { requireIdentity } from "@/lib/private";
import { formatRuntime, genres } from "@/lib/media";

export const metadata = { title: "Statistics" };
type Metrics = {
  movies: number; series: number; episodes: number; minutes: number; known: number; total: number;
  months: ChartPoint[]; years: ChartPoint[]; ratings: ChartPoint[]; genres: ChartPoint[]; actors: ChartPoint[]; directors: ChartPoint[]; formats: ChartPoint[];
};

function Ranked({ title, items }: { title: string; items: ChartPoint[] }) {
  return <section className="panel content-section"><h2>{title}</h2>{items.length ? <dl className="chart-values">{items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.count}</dd></div>)}</dl> : <p>No data available.</p>}</section>;
}

export default async function Statistics({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const [{ db }, params] = await Promise.all([requireIdentity("/stats"), searchParams]);
  const year = typeof params.year === "string" && /^\d{4}$/.test(params.year) ? Number(params.year) : null;
  const { data, error } = await db.rpc("viewing_statistics", { p_year: year });
  if (error || !data) throw new Error("Could not load statistics.");
  const metrics = data as Metrics;
  const summaries = [
    { value: metrics.movies, label: "Movies watched", Icon: Clapperboard },
    { value: metrics.series, label: "Series completed", Icon: Tv },
    { value: metrics.episodes, label: "Episodes tracked", Icon: Activity },
    { value: formatRuntime(metrics.minutes), label: "Known watch time", Icon: Clock3 },
  ];
  return <div className="page-stack">
    <header className="page-heading"><h1>Viewing statistics</h1><p>Based on your recorded viewings and library.</p></header>
    <div className="stat-grid">{summaries.map(({ value, label, Icon }) => <section className="panel stat-tile" key={label}><Icon size={20} /><p>{label}</p><strong>{typeof value === "number" ? value.toLocaleString() : value}</strong></section>)}</div>
    {!metrics.total ? <div className="empty-state"><Activity size={27} /><h2>Start tracking to see your activity</h2><Link href="/discover" className="primary-button">Find a title</Link></div> :
      <>
        <p className="subtle-notice">Known watch time includes {metrics.known} of {metrics.total} diary entries. Rewatches count when their runtimes are known.</p>
        <Form action="/stats" className="inline-form"><label>Activity year<select name="year" defaultValue={year || ""}><option value="">All years</option>{metrics.years.map(item => <option value={item.label} key={item.label}>{item.label}</option>)}</select></label><button className="secondary-button">Apply</button></Form>
        <div className="chart-grid">
          <ActivityChart title="Monthly activity" data={metrics.months} summary={year ? String(year) : "Up to 36 months with recorded activity"} />
          <ActivityChart title="Viewings by year" data={[...metrics.years].reverse()} />
          <ActivityChart title="Personal ratings" data={metrics.ratings} />
          <ActivityChart title="Movies and series" data={metrics.formats} />
          <Ranked title="Most-watched genres" items={metrics.genres.map(item => ({ ...item, label: genres[Number(item.label)] || item.label }))} />
          <Ranked title="Most-watched actors" items={metrics.actors} />
          <Ranked title="Most-watched directors and creators" items={metrics.directors} />
        </div>
      </>}
  </div>;
}
