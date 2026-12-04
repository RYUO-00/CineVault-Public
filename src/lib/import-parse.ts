import { strFromU8, unzipSync } from "fflate";
import { XMLParser } from "fast-xml-parser";
import { statuses, today, type MediaType, type Status, type Title } from "./media";

export type ImportRow = {
  title: string; year?: number; type?: MediaType; id?: number; status?: Status; rating?: number;
  notes?: string; favorite?: boolean; watchedAt?: string;
};
export const MAX_FILE = 4 * 1024 * 1024;
const MAX_ROWS = 1200;
type Input = Record<string, unknown>;

function cells(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const character = input[i];
    if (character === '"' && quoted && input[i + 1] === '"') { value += '"'; i++; }
    else if (character === '"' && (quoted || value.length === 0)) quoted = !quoted;
    else if (!quoted && (character === "," || character === "\n")) {
      row.push(value.replace(/\r$/, ""));
      value = "";
      if (character === "\n") { rows.push(row); row = []; }
    } else value += character;
  }
  if (quoted) throw new Error("A CSV field has an unclosed quote.");
  if (value || row.length) rows.push([...row, value]);
  return rows;
}

const typeOf = (value: unknown): MediaType | undefined => {
  const name = String(value || "").toLowerCase().trim();
  if (["movie", "movies", "film", "films"].includes(name)) return "movie";
  if (["tv", "series", "tv show", "tv series", "shows"].includes(name)) return "tv";
  return undefined;
};
const yearOf = (value: unknown) => {
  const m = String(value ?? "").match(/^(18\d\d|19\d\d|20\d\d|2100)(?:$|-)/);
  return m ? Number(m[1]) : undefined;
};

function readRow(raw: Input): ImportRow | null {
  const metadata = typeof raw.media === "object" && raw.media !== null ? raw.media as Input : {};
  const input = Object.fromEntries(Object.entries({ ...metadata, ...raw }).map(([key, value]) => [key.toLowerCase().trim().replace(/[\s_-]+/g, ""), value]));
  const title = String(input.title || input.name || input.originaltitle || "").replace(/^'(?=[=+\-@])/, "").trim();
  if (!title || title.length > 350) return null;
  const rating = Number(input.rating || input.personalrating);
  const type = typeOf(input.type || input.mediatype);
  const id = Number(input.tmdbid || input.id);
  const yearText = title.match(/\s*\((18\d{2}|19\d{2}|20\d{2}|2100)\)\s*$/);
  const watched = String(input.watchedat || input.watcheddate || "");
  const iso = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2}))?$/.test(watched) && Number.isFinite(Date.parse(watched)) && watched.slice(0, 10) <= today()
    ? watched.length === 10 ? watched + "T00:00:00Z" : new Date(watched).toISOString() : undefined;
  return {
    title: yearText ? title.slice(0, yearText.index).trim() : title,
    year: yearOf(input.year || input.date || input.releasedate || yearText?.[1]),
    type, id: Number.isInteger(id) && id > 0 && id <= 2147483647 && type ? id : undefined,
    status: statuses.find(status => status === input.status) ?? (input.status === "watched" ? "completed" : undefined),
    rating: rating >= .5 && rating <= 10 && Number.isInteger(rating * 2) ? rating : undefined,
    notes: typeof input.notes === "string" ? input.notes.replace(/^'(?=[=+\-@])/, "").slice(0, 6000) : undefined,
    favorite: input.favorite === true || input.favorite === "true" || undefined,
    watchedAt: iso,
  };
}

function plain(lines: string[]) {
  let type: MediaType | undefined;
  const rows: Input[] = [];
  for (const line of lines) {
    const text = line.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, "");
    if (!text) continue;
    const heading = text.replace(/:$/, "").toLowerCase();
    if (/^(?:(?:watched|completed) )?(?:movies|films|tv series|tv shows|series|television)(?: (?:watched|completed))?$/.test(heading)) {
      type = /movies|films/.test(heading) ? "movie" : "tv";
      continue;
    }
    rows.push({ title: text, type });
  }
  return rows;
}

function documentRows(bytes: Uint8Array): Input[] {
  const document = unzipSync(bytes, { filter: entry => entry.name === "word/document.xml" && entry.originalSize <= 2 * 1024 * 1024 })["word/document.xml"];
  if (!document) throw new Error("The DOCX is missing its document body or expands beyond 2 MB.");
  const xml = strFromU8(document);
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("This DOCX contains unsupported XML declarations.");
  const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: true, removeNSPrefix: true, parseTagValue: false, processEntities: true, trimValues: false });
  type Xml = Record<string, Xml[] | string>;
  const paragraphs: string[] = [];
  function walk(nodes: Xml[], text?: string[], depth = 0) {
    if (depth > 64) throw new Error("This DOCX is nested too deeply.");
    for (const node of nodes) {
      for (const [tag, child] of Object.entries(node)) {
        if (tag === "p" && Array.isArray(child)) { const pieces: string[] = []; walk(child, pieces, depth + 1); paragraphs.push(pieces.join("")); }
        else if (tag === "t" && text && Array.isArray(child)) text.push(child.map(element => String(element["#text"] || "")).join(""));
        else if ((tag === "br" || tag === "tab") && text) text.push(tag === "br" ? "\n" : " ");
        else if (Array.isArray(child)) walk(child, text, depth + 1);
      }
    }
  }
  walk(parser.parse(xml));
  return plain(paragraphs.flatMap(line => line.split("\n")));
}

export function parseImport(file: string, bytes: Uint8Array): ImportRow[] {
  if (!bytes.length || bytes.length > MAX_FILE) throw new Error("Choose a file no larger than 4 MB.");
  const suffix = file.split(".").pop()?.toLowerCase();
  const text = () => new TextDecoder("utf-8", { fatal: true }).decode(bytes).replace(/^\uFEFF/, "");
  let rows: Input[];
  if (suffix === "docx") rows = documentRows(bytes);
  else if (suffix === "txt") rows = plain(text().split(/\r?\n/));
  else if (suffix === "csv") {
    const [head, ...body] = cells(text());
    if (!head?.some(cell => /^(title|name)$/i.test(cell.trim()))) throw new Error("CSV files need a column named Title or Name.");
    rows = body.map(row => Object.fromEntries(head.map((key, index) => [key.trim(), row[index] || ""])));
  } else if (suffix === "json") {
    const data: unknown = JSON.parse(text());
    const list: unknown = Array.isArray(data) ? data : data && typeof data === "object" && "library" in data ? data.library : null;
    if (!Array.isArray(list)) throw new Error("JSON must contain a title array or a library array.");
    rows = list.flatMap(item => typeof item === "string" ? [{ title: item }] : item && typeof item === "object" ? [item as Input] : []);
  } else throw new Error("Use a CSV, JSON, TXT or DOCX file.");
  const entries = rows.flatMap(row => { const item = readRow(row); return item ? [item] : []; });
  if (entries.length > MAX_ROWS) throw new Error("Import up to 1,200 titles at a time.");
  if (!entries.length) throw new Error("No titles were found in the file.");
  return entries;
}

const normal = (value: string) => value.normalize("NFKD").toLowerCase().replace(/[\p{M}]/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function matchImport(row: ImportRow, candidates: Title[]) {
  const match = candidates.filter(title => (!row.type || row.type === title.type) && (!row.year || row.year === Number(title.date.slice(0, 4))) &&
    (normal(title.title) === normal(row.title) || normal(title.originalTitle) === normal(row.title)));
  return match.length === 1 ? match[0] : null;
}

export function csv(data: unknown[][]) {
  return data.map(row => row.map(item => {
    let value = item == null ? "" : String(item);
    if (typeof item === "string" && /^[=+\-@\t\r]/.test(value)) value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
}
