"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { FileUp } from "lucide-react";
import type { ImportRow } from "@/lib/import-parse";
import { mediaKey, yearOf, type Title } from "@/lib/media";

type Reviewed = { row: ImportRow; items: Title[]; selected: Title | null; state: "matching" | "review" | "failed" | "done"; existing: string[] };
const batchSize = 8;
const pageSize = 20;

async function send<T>(body: FormData | { action: string; rows: unknown[] }): Promise<T> {
  const response = await fetch("/api/import", body instanceof FormData ? { method: "POST", body } :
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({ error: "The server could not finish the import request." }));
  if (!response.ok) throw new Error(data.error);
  return data;
}
export function ImportReview() {
  const [entries, setEntries] = useState<Reviewed[]>([]);
  const [pending, setPending] = useState(false);
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState("");
  const [summary, setSummary] = useState<{ inserted: number; duplicates: number } | null>(null);
  const seen = new Set<string>();
  const ready = entries.flatMap((entry, index) => {
    if (entry.state !== "review" || !entry.selected) return [];
    const key = mediaKey(entry.selected);
    if (seen.has(key) || entry.existing.includes(key)) return [];
    seen.add(key);
    const { row, selected } = entry;
    return [{ index, data: { ...row, selectedId: selected.id, selectedType: selected.type } }];
  });

  async function match(rows: { row: ImportRow; index: number }[]) {
    for (let offset = 0; offset < rows.length; offset += batchSize) {
      const batch = rows.slice(offset, offset + batchSize);
      try {
        const data = await send<{ matches: { items: Title[]; confident: Title | null }[]; existing: string[] }>({ action: "match", rows: batch.map(item => item.row) });
        setEntries(previous => previous.map((entry, index) => {
          const position = batch.findIndex(item => item.index === index);
          const item = data.matches[position];
          return !item ? entry : { row: batch[position].row, items: item.items, selected: item.confident, state: "review", existing: data.existing };
        }));
      } catch (error) {
        setMessage(error instanceof Error ? error.message : "Matching failed.");
        const unprocessed = new Set(rows.slice(offset).map(item => item.index));
        setEntries(previous => previous.map((entry, index) => unprocessed.has(index) ? { ...entry, state: "failed" } : entry));
        break;
      }
    }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    setSummary(null);
    setPending(true);
    try {
      const { rows } = await send<{ rows: ImportRow[] }>(form);
      setPage(0);
      setEntries(rows.map(row => ({ row, items: [], selected: null, state: "matching", existing: [] })));
      await match(rows.map((row, index) => ({ row, index })));
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not read the file."); }
    finally { setPending(false); }
  }

  async function retry(index: number, term: string) {
    setPending(true);
    setMessage("");
    const { row } = entries[index];
    await match([{ index, row: { ...row, title: term, id: undefined } }]);
    setPending(false);
  }

  async function save() {
    setPending(true);
    setMessage("");
    const totals = { inserted: summary?.inserted || 0, duplicates: summary?.duplicates || 0 };
    try {
      for (let offset = 0; offset < ready.length; offset += 15) {
        const batch = ready.slice(offset, offset + 15);
        const result = await send<{ inserted: number; duplicates: number }>({ action: "commit", rows: batch.map(entry => entry.data) });
        totals.inserted += result.inserted;
        totals.duplicates += result.duplicates;
        const keys = new Set(batch.map(entry => entry.data.selectedType + ":" + entry.data.selectedId));
        setEntries(previous => previous.map(entry => entry.selected && keys.has(mediaKey(entry.selected)) ? { ...entry, state: "done" } : entry));
        setSummary({ ...totals });
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save the selected titles."); }
    finally { setPending(false); }
  }
  const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
  return <>
    <section className="panel content-section"><h2>Choose a file</h2><form className="inline-form" onSubmit={upload}>
      <label>Title list, up to 4 MB<input type="file" name="file" accept=".csv,.json,.txt,.docx" required /></label><button className="primary-button" disabled={pending}><FileUp size={17} />Read and match titles</button>
    </form><p>Use one title per line for text or Word documents. Include a year in parentheses when you know it.</p></section>
    {message && <p role="alert" className="form-error">{message}</p>}
    {pending && <p role="status" className="muted">Working through the selected titles…</p>}
    {summary && <section className="panel content-section"><h2>Import summary</h2><p role="status">{summary.inserted} added / {summary.duplicates} already in your library at import time.</p><Link className="text-link" href="/library">Open your library</Link></section>}
    {entries.length > 0 && <section className="content-section"><div className="section-heading"><div><h2>Review matches</h2><p>{entries.length} extracted / {ready.length} unique selections ready to add</p></div></div>
      {entries.slice(page * pageSize, (page + 1) * pageSize).map((entry, position) => {
        const index = page * pageSize + position;
        const key = entry.selected ? mediaKey(entry.selected) : "";
        const duplicate = key && (entry.existing.includes(key) || entries.slice(0, index).some(item => item.selected && mediaKey(item.selected) === key));
        return <article className="panel import-row" key={index}>
          <div><h3>{entry.row.title}{entry.row.year ? " (" + entry.row.year + ")" : ""}</h3><small>{entry.state === "done" ? "Processed" : duplicate ? "Duplicate selection" : entry.state === "failed" ? "Matching failed" : entry.state === "matching" ? "Matching…" : entry.selected ? "Selected for import" : "Choose a match or skip"}</small></div>
          {entry.state !== "done" && <>
            <label>TMDB match<select disabled={pending} value={key} onChange={event => {
              const selected = entry.items.find(item => mediaKey(item) === event.target.value) || null;
              setEntries(previous => previous.map((item, position) => position === index ? { ...item, selected } : item));
            }}><option value="">Skip this title</option>{entry.items.map(item => <option key={mediaKey(item)} value={mediaKey(item)}>{item.title} / {yearOf(item.date) || "Year unknown"} / {item.type === "movie" ? "Movie" : "Series"}</option>)}</select></label>
            <details className="details-row"><summary>Search again</summary><form className="inline-form" onSubmit={event => { event.preventDefault(); const term = String(new FormData(event.currentTarget).get("query") || ""); void retry(index, term); }}>
              <label>Search title<input name="query" required defaultValue={entry.row.title} maxLength={100} /></label><button className="secondary-button" disabled={pending}>Match</button>
            </form></details>
          </>}
        </article>;
      })}
      {pageCount > 1 && <div className="pagination"><button className="secondary-button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page + 1} of {pageCount}</span><button className="secondary-button" disabled={page + 1 === pageCount} onClick={() => setPage(page + 1)}>Next</button></div>}
      <div><button className="primary-button" disabled={pending || !ready.length} onClick={save}>Import confirmed titles</button></div>
    </section>}
  </>;
}
