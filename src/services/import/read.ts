import "server-only";
import { looksLikeImdb, parseImdb } from "./imdb";
import { parseMyAnimeList } from "./myanimelist";
import type { ImportEntry } from "./types";

export interface ReadList {
  source: "MyAnimeList" | "IMDb";
  entries: ImportEntry[];
  /** Titles in the file that Uwatch has no way to track. */
  skipped: string[];
}

export function readList(file: Uint8Array): ReadList {
  const start = new TextDecoder().decode(file.subarray(0, 2000));
  if (looksLikeImdb(start)) return { source: "IMDb", ...parseImdb(new TextDecoder().decode(file)) };
  return { source: "MyAnimeList", entries: parseMyAnimeList(file), skipped: [] };
}
