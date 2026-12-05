"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Check, ChevronDown, Ellipsis, Eye, Heart, RotateCcw, Star, X } from "lucide-react";
import { updateTracking, type TrackingAction } from "@/app/title/actions";
import { statusLabels, type Title, type Status } from "@/lib/media";

function labelFor(status: Status | null, type: Title["type"]) {
  if (!status || status === "watchlist") return "Set status";
  return status === "completed" && type === "movie" ? "Watched" : statusLabels[status];
}

type ItemState = { status: Status | null; favorite: boolean; priority: number; rating: number | null; saved: boolean };

export function QuickActions({ title, watchlist, state, collections, poster }: {
  title: Pick<Title, "id" | "title" | "type">;
  watchlist: boolean;
  poster: boolean;
  state: ItemState;
  collections: { id: string; name: string }[];
}) {
  const [shown, setShown] = useState(state);
  const [observed, setObserved] = useState(state);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  const [panel, setPanel] = useState<"status" | "actions">("status");
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const router = useRouter();
  if (state.status !== observed.status || state.rating !== observed.rating || state.priority !== observed.priority ||
    state.favorite !== observed.favorite || state.saved !== observed.saved) {
    setObserved(state);
    if (!pending) setShown(state);
  }

  function change(operation: TrackingAction, optimistic: Partial<ItemState> = {}, success = "Saved.") {
    if (busy.current) return;
    busy.current = true;
    const previous = shown;
    setMessage(undefined);
    setShown({ ...shown, ...optimistic });
    start(async () => {
      try {
        const response = await updateTracking({ id: title.id, type: title.type }, operation);
        if (response.error) throw new Error(response.error);
        setMessage({ text: success });
        router.refresh();
      } catch (error) {
        setShown(previous);
        setMessage({ text: error instanceof Error ? error.message : "Could not save the change.", error: true });
      } finally {
        busy.current = false;
      }
    });
  }

  function selectStatus(value: Status | null) {
    dialog.current?.close();
    if (value === shown.status) return;
    const operation: TrackingAction = value === "completed" && title.type === "movie"
      ? { action: "watch", event: crypto.randomUUID() }
      : { action: "status", status: value };
    change(operation, { status: value }, value ? labelFor(value, title.type) + " saved." : "Status cleared.");
  }

  function open(which: typeof panel) {
    setPanel(which);
    dialog.current?.showModal();
  }

  const options: Status[] = title.type === "movie" ? ["completed", "on_hold", "dropped"] : ["watching", "completed", "on_hold", "dropped"];
  const badge = shown.status === "completed" ? { Icon: Check, style: "badge-done", label: labelFor(shown.status, title.type) }
    : shown.status === "watching" ? { Icon: Eye, style: "badge-current", label: "Watching" }
    : shown.saved ? { Icon: Bookmark, style: "", label: "On watchlist" } : null;
  return <div className="library-card-actions">
    {poster && (badge || shown.rating !== null) && <div className="overlay-badges">
      {badge && <span className={badge.style} title={badge.label}><badge.Icon size={14} aria-hidden /><span className="sr-only">{badge.label}</span></span>}
      {shown.rating !== null && <span aria-label={"Personal rating " + shown.rating + " out of 10"}><Star size={12} fill="currentColor" aria-hidden />{shown.rating}</span>}
    </div>}
    <button type="button" className="status-chip" aria-haspopup="dialog" aria-label={title.title + " status: " + labelFor(shown.status, title.type)}
      aria-busy={pending} disabled={pending} onClick={() => open("status")}><span className={"status-dot status-" + (shown.status ?? "none")} />{labelFor(shown.status, title.type)}<ChevronDown size={13} aria-hidden /></button>
    <button type="button" className="card-menu-button" aria-haspopup="dialog" aria-label={"Actions for " + title.title} disabled={pending}
      onClick={() => open("actions")}><Ellipsis size={19} /></button>
    {!poster && shown.rating !== null && <small className="card-rating" aria-label={"Personal rating " + shown.rating + " out of 10"}>★ {shown.rating}</small>}
    {shown.favorite && <Heart className="card-loved" size={12} fill="currentColor" aria-label="Favorite" />}
    {message && <small className={message.error ? "card-error tracking-toast" : "sr-only"} role={message.error ? "alert" : "status"}>{message.text}</small>}
    <dialog ref={dialog} className="card-sheet" aria-label={(panel === "status" ? "Status for " : "Actions for ") + title.title}
      onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="card-sheet-content">
        <header><div><strong>{title.title}</strong><small>{panel === "status" ? "Viewing status" : "Library actions"}</small></div><button type="button" className="icon-button" aria-label="Close title actions" onClick={() => dialog.current?.close()}><X size={19} /></button></header>
        {panel === "status" ? <div className="card-menu-options">
          <button type="button" aria-pressed={shown.saved} onClick={() => {
            dialog.current?.close();
            change({ action: "watchlist", saved: !shown.saved }, { saved: !shown.saved }, shown.saved ? "Removed from watchlist." : "Added to watchlist.");
          }}><Bookmark size={16} aria-hidden /><span>Want to watch</span>{shown.saved && <Check size={17} aria-hidden />}</button>
          {[...options, null].map(value => <button type="button" key={value ?? "clear"} aria-pressed={value === shown.status}
            onClick={() => selectStatus(value)}><span>{value ? labelFor(value, title.type) : "Clear status"}</span>{value === shown.status && <Check size={17} />}</button>)}
        </div> : <div className="card-menu-options">
          <button type="button" onClick={() => { dialog.current?.close(); change({ action: "favorite", favorite: !shown.favorite }, { favorite: !shown.favorite }); }}><Heart size={17} />{shown.favorite ? "Remove favorite" : "Add to favorites"}</button>
          <button type="button" aria-label={shown.saved ? "Remove " + title.title + " from watchlist" : "Add " + title.title + " to watchlist"}
            onClick={() => { dialog.current?.close(); change({ action: "watchlist", saved: !shown.saved }, { saved: !shown.saved }); }}><Bookmark size={17} />{shown.saved ? "Remove from watchlist" : "Add to watchlist"}</button>
          {title.type === "movie" && <button type="button" onClick={() => { dialog.current?.close(); change({ action: "rewatch", event: crypto.randomUUID() }, { status: "completed" }); }}><RotateCcw size={17} />Record a rewatch</button>}
          <label>Your rating<select value={shown.rating ?? ""} onChange={event => { const rating = event.target.value ? Number(event.target.value) : null; dialog.current?.close(); change({ action: "rating", rating }, { rating }); }}>
            <option value="">Unrated</option>{Array.from({ length: 20 }, (_, i) => <option key={i} value={(i + 1) / 2}>{(i + 1) / 2} / 10</option>)}
          </select></label>
          {watchlist && <label>Priority<select value={shown.priority} onChange={event => { const priority = Number(event.target.value); dialog.current?.close(); change({ action: "priority", priority }, { priority }); }}>
            {["None", "Low", "Medium", "High"].map((value, i) => <option key={value} value={i}>{value}</option>)}
          </select></label>}
          {!!collections.length && <label>Add to collection<select value="" onChange={event => { const collectionId = event.target.value; if (!collectionId) return; dialog.current?.close(); change({ action: "collection", collectionId, add: true }); }}>
            <option value="">Choose a collection</option>{collections.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>}
          <details><summary>Remove from library</summary><button type="button" className="destructive" onClick={() => { dialog.current?.close(); change({ action: "remove" }, {}, "Removed from library."); }}>Confirm removal</button></details>
        </div>}
      </div>
    </dialog>
  </div>;
}
