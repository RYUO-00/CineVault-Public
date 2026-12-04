"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Clock3, Search, X } from "lucide-react";
import { mediaHref, mediaKey, yearOf, type Title } from "@/lib/media";
import { Artwork } from "./artwork";

const recentKey = "cinevault:recent-searches";
export function SearchDialog({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<{ term: string; items: Title[]; error?: string }>({ term: "", items: [] });
  const [selected, setSelected] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const term = query.trim();
  const loading = term.length >= 2 && current.term !== term;
  const results = loading ? [] : current.items;
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setOpen(!open); }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [open, setOpen]);
  useEffect(() => {
    if (open && !dialog.current?.open) {
      let items: unknown = [];
      try { items = JSON.parse(localStorage.getItem(recentKey) || "[]"); } catch { /* ignore malformed local data */ }
      dialog.current?.showModal();
      input.current?.focus();
      const timer = window.setTimeout(() => { if (Array.isArray(items)) setRecent(items.filter(item => typeof item === "string").slice(0, 6)); }, 0);
      return () => window.clearTimeout(timer);
    }
    if (!open) dialog.current?.close();
  }, [open]);
  useEffect(() => {
    if (!open || term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/search?q=" + encodeURIComponent(term), { signal: controller.signal });
        const data = await response.json();
        if (!controller.signal.aborted) setCurrent({ term, items: data.items ?? [], error: response.ok ? undefined : data.error });
      } catch {
        if (!controller.signal.aborted) setCurrent({ term, items: [], error: "Search is temporarily unavailable." });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, term]);

  function select(title: Title, navigate = true) {
    const history = [term, ...recent.filter(item => item !== term)].filter(Boolean).slice(0, 6);
    try { localStorage.setItem(recentKey, JSON.stringify(history)); } catch { /* Search remains available without local storage. */ }
    setRecent(history);
    setOpen(false);
    if (navigate) router.push(mediaHref(title));
  }
  return <dialog ref={dialog} className="search-dialog" aria-label="Search titles" onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
    <div className="search-surface">
      <div className="search-input-row">
        <Search aria-hidden size={22} />
        <input ref={input} type="search" aria-label="Search by title" placeholder="Search by title…" maxLength={100} value={query} onChange={event => { setQuery(event.target.value); setSelected(0); }}
          onKeyDown={event => {
            if (!results.length || term.length < 2) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              const next = (selected + (event.key === "ArrowDown" ? 1 : results.length - 1)) % results.length;
              setSelected(next);
              document.getElementById("search-result-" + next)?.scrollIntoView({ block: "nearest" });
            }
            if (event.key === "Enter") { event.preventDefault(); select(results[Math.min(selected, results.length - 1)]); }
          }} />
        <button className="icon-button" aria-label="Close search" onClick={() => setOpen(false)}><X size={20} /></button>
      </div>
      <div className="search-results" aria-live="polite">
        {term.length < 2 ? recent.length ? <div className="recent-searches"><p>Recent searches</p>{recent.map(item => <button key={item} className="quiet-button" onClick={() => { setQuery(item); setSelected(0); input.current?.focus(); }}><Clock3 size={15} />{item}</button>)}</div> : <p className="muted">Enter at least two characters to search.</p> :
          loading ? <p className="muted">Searching…</p> : current.error ? <p className="form-error">{current.error}</p> : !results.length ? <p className="muted">No titles match “{term}”. Try another spelling.</p> :
          results.map((result, index) => <Link id={"search-result-" + index} className={"search-result" + (selected === index ? " search-selected" : "")} href={mediaHref(result)} key={mediaKey(result)} onClick={() => select(result, false)}>
            <Artwork path={result.poster} /><span><strong>{result.title}</strong><small>{[result.type === "movie" ? "Movie" : "TV series", yearOf(result.date)].filter(Boolean).join(" / ")}</small></span><ArrowUpRight size={15} aria-hidden />
          </Link>)}
      </div>
    </div>
  </dialog>;
}
