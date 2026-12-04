"use client";
import { useRef, type ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";

export function Shelf({ title, description, href, children }: { title: string; description?: string; href?: string; children: ReactNode }) {
  const shelf = useRef<HTMLDivElement>(null);
  const scroll = (direction: number) => shelf.current?.scrollBy({
    left: shelf.current.clientWidth * 0.75 * direction,
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  return <section className="shelf">
    <div className="section-heading">
      <div><h2>{title}</h2>{description && <p>{description}</p>}</div>
      <div className="shelf-tools">
        {href && <Link href={href} className="text-link">View all <ArrowUpRight size={14} aria-hidden /></Link>}
        <button className="icon-button scroll-button" onClick={() => scroll(-1)} aria-label={"Scroll " + title + " left"}><ChevronLeft size={17} /></button>
        <button className="icon-button scroll-button" onClick={() => scroll(1)} aria-label={"Scroll " + title + " right"}><ChevronRight size={17} /></button>
      </div>
    </div>
    <div ref={shelf} className="poster-shelf">{children}</div>
  </section>;
}
