"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bookmark, Check, Clock3, Search, X } from "lucide-react";
import { categoryLabel, mediaCategories, mediaHref, mediaKey, parseCategory, yearOf, type MediaCategory, type Title } from "@/lib/media";
import { updateTracking } from "@/app/title/actions";
import { EmptyState } from "./empty-state";
import { Artwork } from "./artwork";

const recentKey = "cinevault:recent-searches";
type SearchResult = Title & { classification: MediaCategory; inLibrary: boolean; saved: boolean; watched: boolean };
export function SearchDialog({ open, setOpen, signedIn }: { open: boolean; setOpen: (open: boolean) => void; signedIn: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<{ key: string; items: SearchResult[]; error?: string }>({ key: "", items: [] });
  const [scope, setScope] = useState("all");
  const [category, setCategory] = useState<MediaCategory | "">("");
  const [notice, setNotice] = useState("");
  const [pending, start] = useTransition();
  const [selected, setSelected] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const term = query.trim();
  const searchKey = new URLSearchParams({ q: term, scope, category }).toString();
  const loading = term.length >= 2 && current.key !== searchKey;
  const results = loading ? [] : current.items;
  useEffect(() => {
    const node = dialog.current;
    if (open && node && !node.open) {
      let items: unknown = [];
      try { items = JSON.parse(localStorage.getItem(recentKey) || "[]"); } catch { /* ignore malformed local data */ }
      node.showModal();
      input.current?.focus();
      const timer = window.setTimeout(() => { if (Array.isArray(items)) setRecent(items.filter(item => typeof item === "string").slice(0, 6)); }, 0);
      return () => { window.clearTimeout(timer); node.close(); };
    }
    if (!open) dialog.current?.close();
  }, [open]);
  useEffect(() => {
    if (!open || term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/search?" + searchKey, { signal: controller.signal });
        const data = await response.json();
        if (!controller.signal.aborted) setCurrent({ key: searchKey, items: data.items ?? [], error: response.ok ? undefined : data.error });
      } catch {
        if (!controller.signal.aborted) setCurrent({ key: searchKey, items: [], error: "Search is temporarily unavailable." });
      }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [open, term, searchKey]);

  function change(title: SearchResult, watch: boolean) {
    if (pending) return;
    setNotice("");
    const restore = (next: SearchResult) => setCurrent(previous => previous.key === searchKey
      ? { ...previous, items: previous.items.map(item => mediaKey(item) === mediaKey(title) ? next : item) } : previous);
    restore({ ...title, inLibrary: true, watched: watch || title.watched, saved: watch ? title.saved : !title.saved });
    start(async () => {
      try {
        const result = await updateTracking(title, watch ? { action: "watch", event: crypto.randomUUID() } : { action: "watchlist", saved: !title.saved });
        if (result.error) throw Error(result.error);
        setNotice(watch ? "Viewing recorded." : title.saved ? "Removed from watchlist." : "Added to watchlist.");
        router.refresh();
      } catch (error) {
        restore(title);
        setNotice(error instanceof Error ? error.message : "Could not save the change.");
      }
    });
  }

  function select(title: Title, navigate = true) {
    const history = [term, ...recent.filter(item => item !== term)].filter(Boolean).slice(0, 6);
    try { localStorage.setItem(recentKey, JSON.stringify(history)); } catch { /* Search remains available without local storage. */ }
    setRecent(history);
    setOpen(false);
    if (navigate) router.push(mediaHref(title));
  }
  return <dialog ref={dialog} className="search-dialog" aria-label="Search titles" onClose={event => { if (!event.currentTarget.open) setOpen(false); }} onClick={event => { if (event.target === event.currentTarget) setOpen(false); }}>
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
      <div className="archive-search-filters">
        {signedIn && <label>Search in<select value={scope} onChange={event => { setScope(event.target.value); setSelected(0); }}><option value="all">TMDB catalog</option><option value="library">My library</option></select></label>}
        <label>Media<select value={category} onChange={event => { setCategory(parseCategory(event.target.value)); setSelected(0); }}><option value="">All media</option>{mediaCategories.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}</select></label>
      </div>
      {notice && <p className="subtle-notice" role="status">{notice}</p>}
      <div className="search-results" aria-live="polite">
        {term.length < 2 ? recent.length ? <div className="recent-searches"><p>Recent searches</p>{recent.map(item => <button key={item} className="quiet-button" onClick={() => { setQuery(item); setSelected(0); input.current?.focus(); }}><Clock3 size={15} />{item}</button>)}</div> : <p className="muted">Enter at least two characters to search.</p> :
          loading ? <p className="muted">Searching…</p> : current.error ? <p className="form-error">{current.error}</p> : !results.length ? <EmptyState kind="search" title={`No titles match “${term}”`} onDiscover={() => setOpen(false)} /> :
          results.map((result, index) => <div key={mediaKey(result)} className="archive-search-result">
            <Link id={"search-result-" + index} className={"search-result" + (selected === index ? " search-selected" : "")} href={mediaHref(result)} onClick={() => select(result, false)}>
              <Artwork path={result.poster} sizes="36px" /><span><strong>{result.title}</strong><small>{[categoryLabel(result.classification), yearOf(result.date), result.inLibrary && "In library"].filter(Boolean).join(" / ")}</small></span><ArrowUpRight size={15} aria-hidden />
            </Link>
            {signedIn && <div className="archive-search-actions">
              <button className="icon-button" type="button" aria-label={(result.saved ? "Remove from watchlist: " : "Add to watchlist: ") + result.title} aria-pressed={result.saved} disabled={pending} onClick={() => change(result, false)}><Bookmark size={17} fill={result.saved ? "currentColor" : "none"} /></button>
              {result.type === "movie" && <button className="icon-button" type="button" aria-label={(result.watched ? "Watched: " : "Mark watched: ") + result.title} disabled={pending || result.watched} onClick={() => change(result, true)}><Check size={17} /></button>}
            </div>}
          </div>)}
      </div>
    </div>
  </dialog>;
}
