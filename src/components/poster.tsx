import Link from "next/link";
import { Film, Tv } from "lucide-react";
import { categoryLabel, categoryOf, mediaHref, mediaKey, yearOf, type Title } from "@/lib/media";
import { Artwork } from "./artwork";
import { PosterArtwork } from "./artwork-tint";

export function Poster({ title, animeOverride }: { title: Title; animeOverride?: boolean | null }) {
  return <Link href={mediaHref(title)} className="poster-card" prefetch={false}>
    <PosterArtwork path={title.poster}><Artwork path={title.poster} /></PosterArtwork>
    <span className="poster-title">{title.title}</span>
    <span className="poster-meta"><span>{title.type === "movie" ? <Film size={12} /> : <Tv size={12} />}{categoryLabel(categoryOf(title, animeOverride))}</span>{yearOf(title.date) && <span>{yearOf(title.date)}</span>}</span>
  </Link>;
}

export function PosterGrid({ items }: { items: Title[] }) {
  return <div className="poster-grid">{items.map(title => <Poster title={title} key={mediaKey(title)} />)}</div>;
}
