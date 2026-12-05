"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Clapperboard, Shuffle, Play, Check } from "lucide-react";
import { LazyMotion, m, useReducedMotion } from "motion/react";
import { pickTonight } from "@/app/tonight/actions";
import { updateTracking } from "@/app/title/actions";
import { mediaHref, mediaKey } from "@/lib/media";
import { moods } from "@/lib/stubs";
import { type TonightInput } from "@/lib/tonight";
import { Artwork } from "./artwork";
import { LogWatch } from "./log-watch";

const motionFeatures = () => import("./hero-motion").then(module => module.default);
const time = { short: "Under 90 min", twoHours: "Around 2 hours", any: "Any length" } as const;
const company = { solo: "Solo", partner: "Partner", friends: "Friends", family: "Family" } as const;
const format = { movie: "Movie", tv: "Series episode", anime: "Anime" } as const;
const mood = Object.fromEntries(moods.map(name => [name, name])) as Record<TonightInput["mood"], string>;
type Pick = NonNullable<Awaited<ReturnType<typeof pickTonight>>["picks"]>[number];

function Chips<K extends string>({ legend, options, value, choose }: { legend: string; options: Record<K,string>; value: K; choose: (next: K) => void }) {
  return <fieldset className="tonight-field"><legend>{legend}</legend><div>{(Object.keys(options) as K[]).map(key => <label key={key}>
    <input className="sr-only" type="radio" name={legend} value={key} checked={value === key} onChange={() => choose(key)} /><span>{options[key]}</span>
  </label>)}</div></fieldset>;
}

export function TonightPicker() {
  const [choice, setChoice] = useState<TonightInput>({ time: "any", company: "solo", mood: "cozy", format: "movie", skip: [] });
  const [picks, setPicks] = useState<Pick[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [watched, setWatched] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [round, setRound] = useState(0);
  const reduced = useReducedMotion();
  const results = useRef<HTMLHeadingElement>(null);
  function choose<K extends "time" | "company" | "mood" | "format">(key: K, value: TonightInput[K]) {
    setChoice(previous => ({ ...previous, [key]: value }));
    setExcluded([]);
  }
  async function shuffle(again = false) {
    if (busy) return;
    const skip = again ? [...new Set([...excluded, ...picks.map(pick => mediaKey(pick.media))])].slice(-9) : [];
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await pickTonight({ ...choice, skip });
      if (response.error) { setError(response.error); return; }
      setPicks(response.picks ?? []); setExcluded(skip); setRound(value => value + 1);
      setNotice(response.picks?.length ? response.picks.length + " picks ready." : "No matches this round. Try a different format or more time.");
      requestAnimationFrame(() => {
        const heading = results.current;
        heading?.focus({ preventScroll: true });
        if (window.matchMedia("(max-width: 780px)").matches) heading?.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" });
      });
    } catch { setError("Could not get your picks. Try again."); }
    finally { setBusy(false); }
  }
  async function start(pick: Pick) {
    const key = mediaKey(pick.media);
    setWatched(current => [...current, key]); setError(""); setNotice("");
    try {
      const response = await updateTracking(pick.media, { action: "status", status: "watching" });
      if (response.error) throw Error(response.error);
      setNotice("Started watching " + pick.media.title + ".");
    } catch (error) {
      setWatched(current => current.filter(value => value !== key));
      setError(error instanceof Error ? error.message : "Could not start watching.");
    }
  }
  return <>
    <form className="panel tonight-options" onSubmit={event => { event.preventDefault(); void shuffle(); }}>
      <Chips legend="Time available" options={time} value={choice.time} choose={value => choose("time",value)} />
      <Chips legend="Mood" options={mood} value={choice.mood} choose={value => choose("mood",value)} />
      <Chips legend="With whom" options={company} value={choice.company} choose={value => choose("company",value)} />
      <Chips legend="Format" options={format} value={choice.format} choose={value => choose("format",value)} />
      <button className="primary-button" disabled={busy}><Shuffle size={18} />{busy ? "Shuffling…" : "Pick something to watch"}</button>
    </form>
    {error && <p role="alert" className="form-error tracking-toast">{error}</p>}
    <p role="status" className={picks.length ? "sr-only" : "muted"}>{notice}</p>
    {round > 0 && <section className="archive-index-section" aria-busy={busy}>
      <div className="section-heading"><h2 ref={results} tabIndex={-1}>Tonight’s picks</h2>
        <button className="secondary-button" disabled={busy || !picks.length} onClick={() => void shuffle(true)}><Shuffle size={16} />Not tonight</button></div>
      <LazyMotion features={motionFeatures}><div className="tonight-picks">
        {picks.map((pick,index) => {
          const key = mediaKey(pick.media);
          const href = mediaHref(pick.media) + (pick.episode ? "?season=" + pick.episode.season + "#episodes" : "");
          return <m.article key={round + key} className="panel tonight-pick" initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : .22, delay: reduced ? 0 : index * .09 }}>
            <Link href={href} className="tonight-pick-heading"><Artwork path={pick.media.poster} sizes="70px" /><div><h3>{pick.media.title}</h3>{pick.episode && <small>S{pick.episode.season} E{pick.episode.number}</small>}<p>{pick.reason}</p></div></Link>
            {pick.providers && <p className="tonight-providers">{pick.providers.link ? <a href={pick.providers.link}>Streaming in {pick.providers.region}</a> : "Streaming in " + pick.providers.region} · {pick.providers.names.join(", ")}<small>Availability from TMDB and JustWatch</small></p>}
            <div className="action-row"><button className="secondary-button" disabled={watched.includes(key)} onClick={() => void start(pick)}>{watched.includes(key) ? <Check size={16} /> : <Play size={16} />}{watched.includes(key) ? "Watching" : "Start watching"}</button>
              <LogWatch title={pick.media} label="Log it" episode={pick.episode ? { ...pick.episode, watched: false } : undefined} /></div>
          </m.article>;
        })}
      </div></LazyMotion>
    </section>}
    {!round && <p className="subtle-notice"><Clapperboard size={17} aria-hidden /> Picks start with your watchlist and on-hold titles.</p>}
  </>;
}
