"use client";
import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight, Film, Layers, Sparkles, Tv } from "lucide-react";
import { LazyMotion, m, useReducedMotion } from "motion/react";
import type { MediaCategory } from "@/lib/media";

const loadMotion = () => import("./hero-motion").then(module => module.default);
const icons = { movie: Film, tv: Tv, anime: Sparkles };

export function Shelf({ title, description, href, category, children }: { title: string; description?: string; href?: string; category?: MediaCategory; children: ReactNode }) {
  const shelf = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const Icon = category ? icons[category] : Layers;
  const scroll = (direction: number) => shelf.current?.scrollBy({
    left: shelf.current.clientWidth * 0.75 * direction,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  return <LazyMotion features={loadMotion}><m.section className="shelf" data-category={category}
    initial={false} whileInView={{ y: [reduced ? 0 : 7, 0], opacity: [reduced ? 1 : .85, 1] }}
    viewport={{ once: true, amount: .18 }} transition={{ duration: reduced ? 0 : .3, ease: "easeOut" }}>
    <div className="section-heading">
      <div><h2><Icon size={20} aria-hidden />{title}</h2>{description && <p>{description}</p>}</div>
      <div className="shelf-tools">
        {href && <Link href={href} className="text-link">View all <ArrowUpRight size={14} aria-hidden /></Link>}
        <m.button whileHover={reduced ? undefined : { scale: 1.08 }} whileTap={reduced ? undefined : { scale: .92 }}
          transition={{ type: "spring", stiffness: 430, damping: 24 }} className="icon-button scroll-button" onClick={() => scroll(-1)} aria-label={"Scroll " + title + " left"}><ChevronLeft size={17} /></m.button>
        <m.button whileHover={reduced ? undefined : { scale: 1.08 }} whileTap={reduced ? undefined : { scale: .92 }}
          transition={{ type: "spring", stiffness: 430, damping: 24 }} className="icon-button scroll-button" onClick={() => scroll(1)} aria-label={"Scroll " + title + " right"}><ChevronRight size={17} /></m.button>
      </div>
    </div>
    <div ref={shelf} className="poster-shelf">{children}</div>
  </m.section></LazyMotion>;
}
