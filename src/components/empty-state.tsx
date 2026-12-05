import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

const copy = {
  library: ["Nothing here yet", "Give the films and series you love a place on your shelf."],
  watchlist: ["Nothing here yet", "Save a few titles for your next movie night."],
  diary: ["No viewings recorded", "Log a movie or episode to remember the night you watched it."],
  collections: ["No collections yet", "Make a shelf for a favorite genre, a director, or a movie night."],
  search: ["No matching titles", "Try another title or explore the catalog."],
} as const;

export function EmptyState({ kind, title, onDiscover }: { kind: keyof typeof copy; title?: string; onDiscover?: () => void }) {
  const [heading, description] = copy[kind];
  return <div className="empty-state">
    <svg className="empty-state-illustration" viewBox="0 0 108 78" fill="none" aria-hidden="true">
      <ellipse cx="53" cy="65" rx="39" ry="7" fill="var(--accent-soft)" />
      <rect x="26" y="17" width="50" height="47" rx="10" transform="rotate(-9 26 17)" fill="var(--raised)" stroke="var(--lavender)" strokeWidth="2" />
      <path d="M23 30a8 8 0 0 1 8-8h45a8 8 0 0 1 8 8v6a6 6 0 0 0 0 12v6a8 8 0 0 1-8 8H31a8 8 0 0 1-8-8v-6a6 6 0 0 0 0-12v-6Z" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="2" />
      <path d="M48 35c0-1.5 1.7-2.5 3-1.7l11 7a2 2 0 0 1 0 3.4l-11 7c-1.3.8-3-.2-3-1.7V35Z" fill="var(--accent)" />
      <path d="M92 11v12M86 17h12M12 38v8M8 42h8" stroke="var(--butter)" strokeWidth="2" strokeLinecap="round" />
    </svg>
    <h2>{title ?? heading}</h2><p>{description}</p>
    <Link href="/discover" className="primary-button" onClick={onDiscover}>Explore Discover <ArrowUpRight size={15} aria-hidden /></Link>
  </div>;
}
