"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCheck, RotateCcw } from "lucide-react";
import { updateTracking } from "@/app/title/actions";
import { formatRuntime, isReleased, type Episode } from "@/lib/media";
import { Artwork } from "./artwork";
import { LogWatch } from "./log-watch";

export function Episodes({ id, title, season, episodes, tracked, signedIn, spoiler }: { id: number; title: string; season: number; episodes: Episode[]; tracked: number[]; signedIn: boolean; spoiler: boolean }) {
  const router = useRouter();
  const [watched, setWatched] = useState(() => new Set(tracked));
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set());
  const released = episodes.filter(episode => isReleased(episode));
  const remaining = released.filter(episode => !watched.has(episode.number));
  function act(mode: "watch" | "unwatch" | "through" | "season" | "rewatch", number?: number) {
    const previous = watched;
    const updated = new Set(watched);
    for (const episode of released) {
      if (mode === "season" || (mode === "through" && episode.number <= (number || 0)) || (mode === "watch" && episode.number === number)) updated.add(episode.number);
      if (mode === "unwatch" && episode.number === number) updated.delete(episode.number);
    }
    setWatched(updated);
    setMessage(null);
    start(async () => {
      try {
        const result = await updateTracking({ type: "tv", id }, { action: "episode", event: crypto.randomUUID(), season, episode: number, mode });
        if (result.error) { setWatched(previous); setMessage({ text: result.error, error: true }); return; }
        setMessage({ text: mode === "rewatch" ? "Rewatch recorded." : "Episode progress saved." });
        router.refresh();
      } catch {
        setWatched(previous);
        setMessage({ text: "Could not save episode progress.", error: true });
      }
    });
  }
  return <div className="content-section">
    {signedIn && <div className="episode-summary panel">
      <div><strong>{released.length - remaining.length} of {released.length} released episodes watched</strong>
        <p>{remaining.length ? "Next in this season: Episode " + remaining[0].number + (spoiler ? "" : ", " + remaining[0].name) : released.length ? "All released episodes in this season are watched." : "No episodes have aired yet."}</p>
        {released.length > 0 && <progress value={released.length - remaining.length} max={released.length} aria-label="Season viewing progress" />}</div>
      <button className="secondary-button" disabled={pending || !remaining.length} onClick={() => act("season")}><CheckCheck size={17} />Mark released season watched</button>
    </div>}
    {message && <p role={message.error ? "alert" : "status"} className={message.error ? "form-error" : "form-success"}>{message.text}</p>}
    <ol className="episode-list">{episodes.map(episode => {
      const available = isReleased(episode);
      const done = watched.has(episode.number);
      const shielded = spoiler && !done && !revealed.has(episode.number);
      return <li key={episode.number} className="episode">
        {shielded ? <div className="spoiler-art" aria-hidden="true" /> : <Artwork path={done || spoiler ? episode.still : null} kind="still" />}
        <div className="episode-copy"><h3>{shielded ? "Episode " + episode.number : episode.number + ". " + (episode.name || "Episode " + episode.number)}</h3>
          <small>{episode.date || "Air date unknown"}{episode.runtime ? " / " + formatRuntime(episode.runtime) : ""}</small>
          {shielded ? <button className="secondary-button spoiler-reveal" type="button" onClick={() => setRevealed(current => new Set([...current, episode.number]))}>Reveal episode {episode.number} spoilers</button> :
            episode.overview && (done || spoiler ? <p>{episode.overview}</p> : available && <details className="details-row"><summary>Show episode synopsis</summary><p>{episode.overview}</p></details>)}
          {signedIn && available && <div className="action-row">
            <LogWatch title={{ id, type: "tv", title }} episode={{ season, number: episode.number, watched: done }} label="Log episode" onSaved={stub => { if (!stub.rewatch) setWatched(current => new Set([...current, episode.number])); }} />
            <button className={done ? "secondary-button" : "quiet-button"} disabled={pending} aria-pressed={done} onClick={() => act(done ? "unwatch" : "watch", episode.number)}><Check size={16} />{done ? "Unmark watched" : "Mark watched"}</button>
            {done ? <button className="quiet-button" disabled={pending} onClick={() => act("rewatch", episode.number)}><RotateCcw size={15} />Rewatch</button> : <button className="quiet-button" disabled={pending} onClick={() => act("through", episode.number)}>Mark through here</button>}
          </div>}
        </div>
      </li>;
    })}</ol>
    {!episodes.length && <p className="muted">Episode information is unavailable for this season.</p>}
  </div>;
}
