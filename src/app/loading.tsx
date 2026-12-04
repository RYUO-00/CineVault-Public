export default function Loading() {
  return <div className="loading-layout" role="status" aria-label="Loading page"><div className="loading-banner" /><div className="poster-grid">{Array.from({ length: 6 }, (_, index) => <div className="loading-poster" key={index} />)}</div></div>;
}
