import Link from "next/link";
import { Film, Tv } from "lucide-react";
import { mediaHref, mediaKey, yearOf, type Title } from "@/lib/media";
import { Artwork } from "./artwork";

export function Poster({ title }: { title: Title }) {
  return <Link href={mediaHref(title)} className="poster-card" prefetch={false}>
    <span className="poster-image"><Artwork path={title.poster} /></span>
    <span className="poster-title">{title.title}</span>
    <span className="poster-meta"><span>{title.type === "movie" ? <Film size={12} /> : <Tv size={12} />}{title.type === "movie" ? "Movie" : "TV series"}</span>{yearOf(title.date) && <span>{yearOf(title.date)}</span>}</span>
  </Link>;
}

export function PosterGrid({ items }: { items: Title[] }) {
  return <div className="poster-grid">{items.map(title => <Poster title={title} key={mediaKey(title)} />)}</div>;
}
