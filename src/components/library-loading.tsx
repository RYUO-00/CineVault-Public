export function LibraryLoading({ name }: { name: string }) {
  return <section className="library-workspace page-stack" aria-busy="true">
    <header className="page-heading archive-intro"><h1>{name}</h1></header>
    <p className="library-count" role="status">Loading titles…</p>
    <div className="poster-grid" aria-hidden="true">{Array.from({ length: 12 }, (_, i) => <div className="artwork artwork-poster library-placeholder" key={i} />)}</div>
  </section>;
}
