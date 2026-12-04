"use client";
import { useId } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartPoint = { label: string; count: number };
export function ActivityChart({ title, data, summary }: { title: string; data: ChartPoint[]; summary?: string }) {
  const heading = useId();
  return <section className="panel content-section" aria-labelledby={heading}><h2 id={heading}>{title}</h2>
    {summary && <p>{summary}</p>}
    {data.length > 0 ? <>
      <div className="chart-area" aria-hidden="true"><ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={200} initialDimension={{ width: 450, height: 210 }}>
        <BarChart data={data} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 12 }} tickLine={false} />
          <YAxis width={36} allowDecimals={false} tick={{ fill: "var(--muted)", fontSize: 12 }} tickLine={false} />
          <Tooltip cursor={{ fill: "var(--raised)" }} contentStyle={{ background: "var(--surface)", color: "var(--ink)", borderColor: "var(--line)" }} />
          <Bar dataKey="count" name="Count" fill="var(--accent)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer></div>
      <details className="details-row"><summary>View chart data</summary><dl className="chart-values">{data.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{item.count}</dd></div>)}</dl></details>
    </> : <p>No data available.</p>}
  </section>;
}
