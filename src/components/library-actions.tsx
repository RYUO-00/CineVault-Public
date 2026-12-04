"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Heart, Trash2 } from "lucide-react";
import { updateTracking, type TrackingAction } from "@/app/title/actions";
import { statusLabels, type Title, type Status } from "@/lib/media";

export function QuickActions({ title, watchlist, priority, favorite }: { title: Title; watchlist: boolean; priority: number; favorite: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  function change(operation: TrackingAction) {
    start(async () => {
      try {
        const response = await updateTracking({ id: title.id, type: title.type }, operation);
        setError(response.error || "");
        if (!response.error) router.refresh();
      } catch { setError("Could not save the change."); }
    });
  }
  return <div className="quick-actions">
    {watchlist ? <>
      <select aria-label={"Priority for " + title.title} value={priority} disabled={pending} onChange={event => change({ action: "priority", priority: Number(event.target.value) })}><option value="0">No priority</option><option value="1">Low</option><option value="2">Medium</option><option value="3">High</option></select>
      <button className="quiet-button" disabled={pending} onClick={() => change(title.type === "movie" ? { action: "watch", event: crypto.randomUUID() } : { action: "status", status: "watching" })}><Check size={15} />{title.type === "movie" ? "Mark watched" : "Start watching"}</button>
      <button className="icon-button" aria-label={"Remove " + title.title + " from watchlist"} disabled={pending} onClick={() => change({ action: "watchlist", saved: false })}><Trash2 size={16} /></button>
    </> : <div className="archive-quick-actions">
      <select aria-label={"Quick status for " + title.title} value="" disabled={pending} onChange={event => change(event.target.value === "completed" && title.type === "movie" ?
        { action: "watch", event: crypto.randomUUID() } : { action: "status", status: event.target.value === "clear" ? null : event.target.value as Status })}>
        <option value="" disabled>Change status</option>{Object.entries(statusLabels).filter(([key]) => key !== "watchlist").map(([key, value]) => <option value={key} key={key}>{key === "completed" && title.type === "movie" ? "Watched" : value}</option>)}<option value="clear">Clear status</option>
      </select>
      <button className="icon-button" type="button" disabled={pending} aria-label={"Favorite " + title.title} aria-pressed={favorite} onClick={() => change({ action: "favorite", favorite: !favorite })}><Heart size={16} fill={favorite ? "currentColor" : "none"} /></button>
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}
