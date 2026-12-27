import "server-only";
import { LibraryError } from "@/services/library/commands";
import { realDay, type ImportEntry } from "./types";

const FILMS = new Set(["movie", "tvmovie", "short", "tvshort", "video", "tvspecial"]);
const SHOWS = new Set(["tvseries", "tvminiseries"]);

/** Standard CSV: quoted fields may hold commas, doubled quotes and line breaks. */
export function readCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') field += text[++i];
      else quoted = false;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n") {
      rows.push([...row, field]);
      row = [];
      field = "";
    } else if (char !== "\r") field += char;
  }
  if (field || row.length > 0) rows.push([...row, field]);
  return rows;
}

/** More movies than this rated on one day is someone catching up on ratings, not a day's viewing. */
const BUSY_DAY = 3;

export interface ImdbList {
  entries: ImportEntry[];
  skipped: string[];
}

/** Reads both the ratings and the watchlist export; a title without a rating is one still to watch. */
export function parseImdb(text: string): ImdbList {
  const [header = [], ...rows] = readCsv(text.replace(/^\uFEFF/, ""));
  const column = new Map(header.map((name, index) => [name.trim().toLowerCase(), index]));
  const today = new Date().toISOString().slice(0, 10);
  const entries = new Map<string, ImportEntry>();
  const skipped: string[] = [];

  for (const row of rows) {
    const get = (name: string) => row[column.get(name) ?? -1]?.trim() ?? "";
    const imdbId = get("const");
    const title = get("title");
    if (!/^tt\d{5,12}$/.test(imdbId) || !title) continue;

    const type = get("title type").toLowerCase().replace(/[^a-z]/g, "");
    const film = FILMS.has(type);
    // Single episodes and games have no place of their own in a library of titles.
    if (!film && !SHOWS.has(type)) {
      skipped.push(title);
      continue;
    }
    const score = Number(get("your rating"));
    const rating = Number.isInteger(score) && score >= 1 && score <= 10 ? score : null;
    const ratedOn = realDay(get("date rated"));
    const year = Number(get("year"));
    entries.set(imdbId, {
      key: `imdb:${imdbId}`,
      malId: null,
      imdbId,
      medium: film ? "film" : "television",
      format: film ? "movie" : "series",
      title,
      year: year > 1870 && year < 2200 ? year : null,
      genres: get("genres").split(",").map((genre) => genre.trim()).filter(Boolean),
      runtimeMinutes: Math.trunc(Number(get("runtime (mins)"))) || null,
      totalUnits: null,
      status: rating === null ? "planned" : "completed",
      units: 0,
      progressKnown: false,
      rating,
      rewatchCount: 0,
      priority: 0,
      notes: get("description").slice(0, 2000) || null,
      startedOn: null,
      // The day a film was rated stands in for the day it was seen. A whole series isn't seen in a day.
      completedOn: film && rating !== null && ratedOn && ratedOn <= today ? ratedOn : null,
    });
  }
  if (entries.size === 0) throw new LibraryError("That list has no movies or shows in it.");
  const perDay = new Map<string, number>();
  for (const { completedOn } of entries.values()) if (completedOn) perDay.set(completedOn, (perDay.get(completedOn) ?? 0) + 1);
  const dated = [...entries.values()].map((entry) =>
    entry.completedOn && perDay.get(entry.completedOn)! > BUSY_DAY ? { ...entry, completedOn: null } : entry,
  );
  return { entries: dated, skipped };
}

export const looksLikeImdb = (text: string) => /^\uFEFF?[^\n]*\bConst\b[^\n]*\bTitle Type\b/.test(text);
