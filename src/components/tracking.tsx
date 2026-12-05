"use client";
import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Bookmark, Check, Heart, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import { updateTracking, type TrackingAction } from "@/app/title/actions";
import { statusLabels, statuses, type Status, type Title } from "@/lib/media";
import type { Collection, LibraryEntry } from "@/lib/private";
import { LogWatch } from "./log-watch";

type TrackingEntry = Pick<LibraryEntry,"status" | "watchlisted" | "favorite" | "rating" | "notes" | "spoiler" | "priority" | "anime_override">;

export function Tracking({ title, entry, collections, membership }: { title: Pick<Title,"id" | "type" | "title">; entry: TrackingEntry | null; collections: Pick<Collection,"id" | "name">[]; membership: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState(entry?.status ?? null);
  const [saved, setSaved] = useState(entry?.watchlisted ?? entry?.status === "watchlist");
  const [favorite, setFavorite] = useState(entry?.favorite ?? false);
  const [hasEntry, setHasEntry] = useState(!!entry);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [selected, setSelected] = useState("");
  function change(operation: TrackingAction, text: string, optimistic?: () => void, rollback?: () => void) {
    setMessage(null);
    optimistic?.();
    start(async () => {
      try {
        const result = await updateTracking({ id: title.id, type: title.type }, operation);
        if (result.error) { rollback?.(); setMessage({ text: result.error, error: true }); return; }
        setHasEntry(operation.action === "remove" ? false : operation.action === "collection" ? hasEntry : true);
        setMessage({ text });
        router.refresh();
      } catch {
        rollback?.();
        setMessage({ text: "Could not save this change. Try again.", error: true });
      }
    });
  }
  function notes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    change({ action: "notes", notes: String(form.get("notes") || ""), spoiler: form.get("spoiler") === "on" }, "Notes saved.");
  }
  function updateStatus(next: Status | null) {
    change({ action: "status", status: next }, next ? statusLabels[next] + " saved." : "Status cleared.", () => setStatus(next), () => setStatus(status));
  }

  return <section className="panel content-section" id="tracking">
    <h2>Personal tracking</h2>
    <div className="action-row">
      {title.type === "movie" && <LogWatch title={title} rewatch={status === "completed"} onSaved={() => setStatus("completed")} />}
      <button className="primary-button" disabled={pending} aria-pressed={saved} onClick={() => change({ action: "watchlist", saved: !saved }, saved ? "Removed from watchlist." : "Watchlist saved.", () => setSaved(!saved), () => setSaved(saved))}>
        {saved ? <Check size={17} /> : <Bookmark size={17} />}{saved ? "On watchlist" : "Add to watchlist"}
      </button>
      {title.type === "movie" && <button className="secondary-button" disabled={pending || status === "completed"} onClick={() => change({ action: "watch", event: crypto.randomUUID() }, "Viewing recorded.", () => setStatus("completed"), () => setStatus(status))}><Check size={17} />{status === "completed" ? "Watched" : "Mark watched"}</button>}
      {title.type === "movie" && status === "completed" && <button className="quiet-button" disabled={pending} onClick={() => updateStatus(null)}>Clear watched status</button>}
      <button className="secondary-button" disabled={pending} aria-pressed={favorite} onClick={() => change({ action: "favorite", favorite: !favorite }, favorite ? "Removed from favorites." : "Added to favorites.", () => setFavorite(!favorite), () => setFavorite(favorite))}><Heart size={17} fill={favorite ? "currentColor" : "none"} />{favorite ? "Favorited" : "Favorite"}</button>
      {title.type === "movie" && <button className="secondary-button" disabled={pending} onClick={() => change({ action: "rewatch", event: crypto.randomUUID() }, "Rewatch recorded.", () => setStatus("completed"), () => setStatus(status))}><RotateCcw size={16} />Record rewatch</button>}
    </div>
    <div className="tracking-fields">
      <label>Library status<select value={status === "watchlist" ? "" : status || ""} disabled={pending} onChange={event => {
        const next = event.target.value as Status | "";
        if (next === "completed" && title.type === "movie") change({ action: "watch", event: crypto.randomUUID() }, "Viewing recorded.", () => setStatus(next), () => setStatus(status));
        else updateStatus(next || null);
      }}><option value="">No status</option>{statuses.filter(value => value !== "watchlist").map(value => <option key={value} value={value}>{value === "completed" && title.type === "movie" ? "Watched" : statusLabels[value]}</option>)}</select></label>
      <label><span className="inline-label"><Star size={13} aria-hidden />Your rating</span><select key={entry?.rating || "empty"} defaultValue={entry?.rating ?? ""} disabled={pending} onChange={event => {
        const oldValue = entry?.rating?.toString() || "";
        const select = event.currentTarget;
        change({ action: "rating", rating: select.value ? Number(select.value) : null }, "Rating saved.", undefined, () => { select.value = oldValue; });
      }}><option value="">Unrated</option>{Array.from({ length: 20 }, (_, index) => (index + 1) / 2).map(value => <option key={value} value={value}>{value} / 10</option>)}</select></label>
      {saved && <label>Watchlist priority<select defaultValue={entry?.priority ?? 0} disabled={pending} onChange={event => change({ action: "priority", priority: Number(event.target.value) }, "Priority saved.")}><option value="0">None</option><option value="1">Low</option><option value="2">Medium</option><option value="3">High</option></select></label>}
    </div>
    <details className="details-row"><summary>Personal notes {entry?.spoiler && <span className="muted">(contains spoilers)</span>}</summary>
      <form className="stacked-form" onSubmit={notes}><label>Notes<textarea name="notes" maxLength={6000} defaultValue={entry?.notes} /></label><label className="checkbox-label"><input type="checkbox" name="spoiler" defaultChecked={entry?.spoiler} />Contains spoilers</label><button className="secondary-button" disabled={pending}>Save notes</button></form>
    </details>
    <details className="details-row tracking-collections"><summary>Collections</summary><div className="inline-form">
      {collections.length ? <><label>Collection<select value={selected} onChange={event => setSelected(event.target.value)}><option value="">Choose a collection</option>{collections.map(collection => <option key={collection.id} value={collection.id}>{collection.name}{membership.includes(collection.id) ? " (added)" : ""}</option>)}</select></label>
      <button className="secondary-button" disabled={!selected || pending} onClick={() => change({ action: "collection", collectionId: selected, add: !membership.includes(selected) }, "Collection updated.")}><Plus size={16} />{membership.includes(selected) ? "Remove" : "Add to collection"}</button></> : <Link className="text-link" href="/collections">Create a collection</Link>}
    </div></details>
    {hasEntry && <details className="details-row"><summary>Archive category</summary><div className="inline-form"><label>Classify in my library<select key={String(entry?.anime_override)} defaultValue={entry?.anime_override == null ? "automatic" : String(entry.anime_override)} disabled={pending} onChange={event => {
      const select = event.currentTarget;
      change({ action: "classification", anime: select.value === "automatic" ? null : select.value === "true" }, "Archive category saved.", undefined, () => { select.value = entry?.anime_override == null ? "automatic" : String(entry.anime_override); });
    }}><option value="automatic">Automatic</option><option value="true">Anime</option><option value="false">{title.type === "movie" ? "Movies" : "TV Series"}</option></select></label></div></details>}
    {hasEntry && <details className="details-row"><summary>Remove from library</summary><p className="muted">Your viewing history is kept in the diary.</p><button className="quiet-button destructive" disabled={pending} onClick={() => change({ action: "remove" }, "Title removed from library.", () => { setStatus(null); setFavorite(false); setSaved(false); }, () => { setStatus(status); setFavorite(favorite); setSaved(saved); })}><Trash2 size={16} />Remove title</button></details>}
    {message && <p role={message.error ? "alert" : "status"} className={message.error ? "form-error tracking-toast" : "form-success"}>{message.text}</p>}
  </section>;
}
