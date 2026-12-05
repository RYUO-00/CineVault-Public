export function HomeShelvesLoading() {
  return <div className="home-shelves" role="status"><span className="sr-only">Loading the catalog…</span>{[0,1,2].map(index =>
    <section key={index} aria-hidden="true"><div className="skeleton-line" /><div className="poster-shelf skeleton-shelf">{Array.from({length:6},(_, item) =>
      <div key={item}><div className="loading-poster" /><div className="skeleton-line skeleton-caption" /></div>)}</div></section>)}</div>;
}

export function RouteSkeleton({ kind }: { kind: "catalog" | "title" | "diary" | "stats" | "tonight" }) {
  const label = { catalog: "Loading catalog", title: "Loading title", diary: "Loading watch diary", stats: "Loading viewing statistics", tonight: "Loading Tonight" }[kind];
  return <div className="page-stack" role="status"><span className="sr-only">{label}</span>
    {kind === "title" ? <div className="detail-hero skeleton-title" aria-hidden="true"><div className="detail-header"><div className="loading-poster" /><div><div className="skeleton-line" /><div className="skeleton-line skeleton-caption" /></div></div></div> :
      <div className="skeleton-line skeleton-heading" aria-hidden="true" />}
    {kind === "catalog" && <><div className="skeleton-line" /><div className="poster-grid" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <div key={index}><div className="loading-poster" /><div className="skeleton-line skeleton-caption" /></div>)}</div></>}
    {kind === "title" && <div className="panel skeleton-panel" aria-hidden="true" />}
    {kind === "diary" && <><div className="skeleton-line" /><div className="ticket-wall" aria-hidden="true">{[0,1,2,3,4,5].map(index => <div key={index} className="loading-ticket" />)}</div></>}
    {kind === "stats" && <><div className="stat-grid" aria-hidden="true">{[0,1,2,3].map(index => <div key={index} className="panel skeleton-panel" />)}</div><div className="chart-grid" aria-hidden="true"><div className="panel skeleton-chart" /><div className="panel skeleton-chart" /></div></>}
    {kind === "tonight" && <div className="panel skeleton-chart" aria-hidden="true" />}
  </div>;
}
