"use client";
import { useState, useTransition, type ReactNode } from "react";
import { AnimatePresence, LazyMotion, m, useReducedMotion } from "motion/react";
import Link from "next/link";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Clock3, Plus } from "lucide-react";
import { ArtworkTint } from "./artwork-tint";
import { updateTracking } from "@/app/title/actions";
import { formatRuntime, genres, mediaHref, mediaKey, yearOf } from "@/lib/media";
import type { Featured as Feature } from "@/lib/curated";

const loadMotion = () => import("./hero-motion").then(module => module.default);

export function Featured({ items, signedIn, saved, ratings }: { items: Feature[]; signedIn: boolean; saved: string[]; ratings?: ReactNode[] }) {
  const [index, setIndex] = useState(0);
  const [watchlist, setWatchlist] = useState(() => new Set(saved));
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState("");
  const reduced = useReducedMotion();
  const item = items[index];
  const key = mediaKey(item);
  const added = watchlist.has(key);
  const href = mediaHref(item);
  const step = (offset: number) => setIndex(previous => (previous + offset + items.length) % items.length);
  return <section className="hero" aria-label="Featured titles"><LazyMotion features={loadMotion}>
    <ArtworkTint path={"/featured/" + item.still + "-small.webp"} local />
    <AnimatePresence initial={false}>
      <m.div key={mediaKey(item)} className="hero-slide" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : .2 }}>
        <picture className="artwork hero-image">
          <source media="(max-width: 700px)" srcSet={"/featured/" + item.still + "-small.webp"} />
          {/* The bundled WebP assets are already resized for the two picture sources. */}
          <img src={"/featured/" + item.still + ".webp"} fetchPriority={index === 0 ? "high" : "auto"} width={1280} height={720} alt="" />
        </picture>
        <div className="hero-shade" />
        <div className="hero-content">
          <h1>{item.title}</h1>
          <div className="hero-meta">
            <span>{item.type === "movie" ? "Featured film" : "Featured series"}</span>
            {yearOf(item.date) && <span>{yearOf(item.date)}</span>}
            {item.genres.slice(0, 2).map(genre => genres[genre] && <span key={genre}>{genres[genre]}</span>)}
            {item.runtime && <span><Clock3 size={14} aria-hidden /> {formatRuntime(item.runtime)}</span>}
            {ratings?.[index]}
          </div>
          <p className="hero-overview">{item.overview || item.tagline}</p>
          <div className="hero-actions">
            <Link href={href} className="primary-button">View details <ArrowUpRight size={16} aria-hidden /></Link>
            {signedIn ? <button className="secondary-button" disabled={pending} aria-pressed={added} onClick={() => {
              const previous = watchlist;
              const next = new Set(previous);
              if (added) next.delete(key); else next.add(key);
              setWatchlist(next);
              setNotice("");
              start(async () => {
                try {
                  const { error } = await updateTracking({ id: item.id, type: item.type }, { action: "watchlist", saved: !added });
                  if (error) { setWatchlist(previous); setNotice(error); }
                  else setNotice(added ? "Removed from watchlist." : "Added to watchlist.");
                } catch { setWatchlist(previous); setNotice("Could not save to watchlist."); }
              });
            }}>{added ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />}{added ? "On watchlist" : "Watchlist"}</button> :
              <Link href={"/account?next=" + encodeURIComponent(href + "#tracking")} className="secondary-button"><Plus size={18} aria-hidden /> Watchlist</Link>}
          </div>
          <span className="sr-only" role="status">{notice}</span>
        </div>
      </m.div>
    </AnimatePresence>
    {items.length > 1 && <div className="hero-controls">
      <div className="slide-dots" aria-label="Featured title selection">{items.map((item, position) => <button key={mediaKey(item)} aria-label={"Feature " + item.title} aria-pressed={position === index} onClick={() => setIndex(position)}><span /></button>)}</div>
      <div className="hero-arrows"><button aria-label="Previous featured title" className="icon-button" onClick={() => step(-1)}><ChevronLeft size={19} /></button><button aria-label="Next featured title" className="icon-button" onClick={() => step(1)}><ChevronRight size={19} /></button></div>
    </div>}
  </LazyMotion></section>;
}
