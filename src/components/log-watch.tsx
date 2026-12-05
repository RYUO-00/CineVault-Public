"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Ticket, X } from "lucide-react";
import { LazyMotion, m, useReducedMotion } from "motion/react";
import { TicketStub } from "./ticket-stub";
import { ShareStub } from "./share-stub";
import { logWatch } from "@/app/diary/log";
import { moods } from "@/lib/stubs";
import { today, type Title } from "@/lib/media";
import type { WatchEvent } from "@/lib/private";

const loadMotion = () => import("./hero-motion").then(module => module.default);
type EpisodeChoice = { season: number; number: number; watched: boolean };

export function LogWatch({ title, episode, rewatch = false, label = "Log a watch", onSaved }: {
  title: Pick<Title, "id" | "type" | "title">; episode?: EpisodeChoice; rewatch?: boolean; label?: string; onSaved?: (stub: WatchEvent) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const eventId = useRef("");
  const trigger = useRef<HTMLButtonElement>(null);
  const [opened, setOpened] = useState(false);
  const [stub, setStub] = useState<WatchEvent | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const done = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const reduced = useReducedMotion();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const get = (name: string) => String(form.get(name) ?? "");
    setError("");
    setPending(true);
    try {
      const result = await logWatch({ id: title.id, type: title.type }, {
        event: eventId.current, date: get("date"), companions: get("companions"), venue: get("venue"),
        mood: get("mood"), notes: get("notes"), rewatch: form.has("rewatch"),
        rating: get("rating") ? Number(get("rating")) : null,
        ...(episode && { episode: { season: episode.season, number: episode.number } }),
      });
      if ("error" in result) { setError(result.error); return; }
      setStub(result.stub);
      window.requestAnimationFrame(() => done.current?.focus());
    } catch { setError("Could not save the viewing. Try again."); }
    finally { setPending(false); }
  }
  function close() {
    setOpened(false);
    if (stub) { onSaved?.(stub); router.refresh(); }
    trigger.current?.focus();
  }
  return <>
    <button type="button" ref={trigger} className="secondary-button" onClick={() => {
      setStub(null);
      setError("");
      eventId.current = crypto.randomUUID();
      setOpened(true);
      dialog.current?.showModal();
    }}><Ticket size={16} aria-hidden />{label}</button>
    <dialog ref={dialog} className="card-sheet log-sheet" aria-label="Log a watch" onClose={close} onCancel={event => { if (pending) event.preventDefault(); }}>
      {opened && <div className="card-sheet-content">
        <header><div><strong>{stub ? "Your ticket is printed" : "Log a watch"}</strong><small>{title.title}{episode && " · S" + episode.season + " E" + episode.number}</small></div>
          <button type="button" className="icon-button" aria-label="Close log dialog" disabled={pending} onClick={() => dialog.current?.close()}><X size={19} /></button>
        </header>
        {stub ? <div className="ticket-print">
          <LazyMotion features={loadMotion}><m.div initial={reduced ? false : { opacity: 0, y: -18, clipPath: "inset(0 0 80% 0)" }} animate={{ opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }} transition={{ duration: reduced ? 0 : .38 }}><TicketStub event={stub} /></m.div></LazyMotion>
          <div className="action-row"><ShareStub id={stub.id} /><button type="button" ref={done} className="primary-button" onClick={() => dialog.current?.close()}>Done</button></div>
        </div> : <form className="stacked-form log-form" onSubmit={submit}>
          <div className="tracking-fields">
            <label>Watched date (UTC)<input autoFocus name="date" type="date" required max={today()} defaultValue={today()} /></label>
            <label>Who with<input name="companions" maxLength={120} autoComplete="off" /></label>
            <label>Where<input name="venue" maxLength={80} autoComplete="off" /></label>
            <label>Mood<select name="mood"><option value="">Choose a mood</option>{moods.map(mood => <option key={mood} value={mood}>{mood}</option>)}</select></label>
            <label>Rating<select name="rating"><option value="">Leave rating unchanged</option>{Array.from({length:20}, (_, index) => (index + 1) / 2).map(value => <option key={value} value={value}>{value} / 10</option>)}</select></label>
            <label className="checkbox-label"><input name="rewatch" type="checkbox" defaultChecked={episode?.watched ?? rewatch} />Rewatch</label>
          </div>
          <label>One-line note<input name="notes" maxLength={280} autoComplete="off" /></label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button className="primary-button" disabled={pending}>{pending ? "Printing…" : "Save and print ticket"}</button>
        </form>}
      </div>}
    </dialog>
  </>;
}
