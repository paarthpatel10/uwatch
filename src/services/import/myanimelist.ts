import "server-only";
import { gunzipSync } from "node:zlib";
import type { Format, Status } from "@/domain/media";
import { LibraryError } from "@/services/library/commands";
import { realDay, type ImportEntry } from "./types";

const MAX_BYTES = 50 * 1024 * 1024;
const NOT_A_LIST = "That file couldn't be read. Choose the .xml or .xml.gz file from MyAnimeList, or the .csv from IMDb.";

const STATUS: Record<string, Status> = {
  watching: "watching",
  reading: "watching",
  completed: "completed",
  "on-hold": "on_hold",
  dropped: "dropped",
  "plan to watch": "planned",
  "plan to read": "planned",
};
const PRIORITY: Record<string, number> = { low: 0, medium: 1, high: 2 };
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const decode = (text: string) =>
  text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w+));/gi, (match, dec, hex, name) => {
    if (name) return ENTITIES[name.toLowerCase()] ?? match;
    const code = dec ? Number(dec) : Number.parseInt(hex, 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

/** The export is a flat, regular file, so one pass over its tags is enough. CDATA is never read as markup. */
function readEntries(xml: string): { kind: "anime" | "manga"; fields: Map<string, string> }[] {
  const entries: ReturnType<typeof readEntries> = [];
  let current: (typeof entries)[number] | null = null;
  const token = /<(\w+)>\s*(?:<!\[CDATA\[([\s\S]*?)\]\]>|([^<]*))\s*<\/\1>|<(\/?)(anime|manga)>/g;
  for (const [, tag, cdata, text, closing, kind] of xml.matchAll(token)) {
    if (kind) {
      if (closing && current) entries.push(current);
      current = closing ? null : { kind: kind as "anime" | "manga", fields: new Map() };
    } else if (current && tag) {
      current.fields.set(tag, cdata ?? decode(text ?? "").trim());
    }
  }
  return entries;
}

const count = (value: string | undefined) => Math.min(100_000, Math.max(0, Math.trunc(Number(value)) || 0));

function formatOf(kind: "anime" | "manga", type: string): Format {
  if (kind === "manga") return "series";
  if (type === "Movie") return "movie";
  return type === "Special" || type === "TV Special" || type === "OVA" ? "special" : "series";
}

export function parseMyAnimeList(file: Uint8Array): ImportEntry[] {
  let xml: string;
  try {
    const zipped = file[0] === 0x1f && file[1] === 0x8b;
    xml = new TextDecoder().decode(zipped ? gunzipSync(file, { maxOutputLength: MAX_BYTES }) : file);
  } catch {
    throw new LibraryError(NOT_A_LIST);
  }
  if (!xml.includes("<myanimelist>")) throw new LibraryError(NOT_A_LIST);

  const today = new Date().toISOString().slice(0, 10);
  const byId = new Map<string, ImportEntry>();
  for (const { kind, fields } of readEntries(xml)) {
    const get = (...names: string[]) => names.map((name) => fields.get(name)).find((value) => value !== undefined);
    const malId = count(get("series_animedb_id", "manga_mangadb_id"));
    const title = get("series_title", "manga_title");
    const listed = STATUS[(get("my_status") ?? "").toLowerCase()];
    if (!malId || !title || !listed) continue;

    const repeating = get("my_rewatching", "my_rereading") === "1";
    const completedOn = realDay(get("my_finish_date"));
    const startedOn = realDay(get("my_start_date"));
    const score = count(get("my_score"));
    byId.set(`${kind}:${malId}`, {
      key: `mal:${kind}:${malId}`,
      malId,
      imdbId: null,
      medium: kind,
      title,
      format: formatOf(kind, get("series_type") ?? ""),
      year: null,
      genres: [],
      runtimeMinutes: null,
      progressKnown: true,
      totalUnits: count(get("series_episodes", "manga_chapters")) || null,
      status: repeating ? "rewatching" : listed,
      units: count(repeating ? get("my_rewatching_ep") : get("my_watched_episodes", "my_read_chapters")),
      rating: score >= 1 && score <= 10 ? score : null,
      rewatchCount: count(get("my_times_watched", "my_times_read")),
      priority: PRIORITY[(get("my_priority") ?? "").toLowerCase()] ?? 0,
      notes: get("my_comments")?.trim().slice(0, 2000) || null,
      startedOn: startedOn && startedOn <= (completedOn ?? today) ? startedOn : null,
      completedOn: completedOn && completedOn <= today && (listed === "completed" || repeating) ? completedOn : null,
    });
  }
  if (byId.size === 0) throw new LibraryError("That list has no titles in it.");
  return [...byId.values()];
}
