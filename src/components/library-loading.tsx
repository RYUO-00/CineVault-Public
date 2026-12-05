export function LibraryLoading({ name }: { name: string }) {
  return <section className="library-workspace page-stack" aria-busy="true">
    <header className="page-heading archive-intro"><h1>{name}</h1></header>
    <p className="library-count sr-only" role="status">Loading titles…</p>
    <div className="skeleton-line" aria-hidden="true" /><div className="skeleton-line" aria-hidden="true" />
    <div className="poster-grid" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <div key={i}><div className="loading-poster" /><div className="skeleton-line skeleton-caption" /></div>)}</div>
  </section>;
}
