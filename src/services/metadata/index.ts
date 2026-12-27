import "server-only";
import { env } from "@/config/env";
import type { Medium } from "@/domain/media";
import { posterAccent } from "./accent";
import { anilist } from "./anilist";
import { ProviderError } from "./http";
import { tmdb } from "./tmdb";
import { tvmaze } from "./tvmaze";
import type { ExternalRef, MetadataProvider, SearchOutcome, SearchResult, TitleDetails } from "./types";

const providers: Record<ExternalRef["provider"], MetadataProvider> = { tmdb, anilist, tvmaze };

export const MOVIE_SEARCH_NOTICE = "Movie search needs a free TMDB key. Shows, anime and manga work without one.";

export function isMovieSearchReady() {
  return Boolean(env.tmdbToken);
}

/** One failing provider never hides another's results. */
export async function searchTitles(query: string, medium: Medium | null): Promise<SearchOutcome> {
  const notices: string[] = [];
  const jobs: Promise<SearchResult[]>[] = [];
  const wants = (...mediums: Medium[]) => medium === null || mediums.includes(medium);

  if (env.tmdbToken) {
    if (wants("film", "television")) jobs.push(tmdb.search(query, medium));
  } else {
    if (wants("television")) jobs.push(tvmaze.search(query, medium));
    if (wants("film")) notices.push(MOVIE_SEARCH_NOTICE);
  }
  if (wants("anime", "manga")) jobs.push(anilist.search(query, medium));

  const results: SearchResult[] = [];
  for (const outcome of await Promise.allSettled(jobs)) {
    if (outcome.status === "fulfilled") results.push(...outcome.value);
    else notices.push(outcome.reason instanceof ProviderError ? outcome.reason.message : "One source failed to respond.");
  }
  return { results: rank(results, query), notices };
}

/** Exact and prefix matches first; otherwise keep each provider's own order, interleaved. */
export function rank(results: SearchResult[], query: string): SearchResult[] {
  const needle = query.trim().toLowerCase();
  const score = (title: string) => {
    const t = title.toLowerCase();
    return t === needle ? 0 : t.startsWith(needle) ? 1 : t.includes(needle) ? 2 : 3;
  };
  const seen: Partial<Record<Medium, number>> = {};
  return results
    .map((result) => {
      const order = (seen[result.medium] = (seen[result.medium] ?? 0) + 1);
      return { result, score: score(result.title), order };
    })
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .map((entry) => entry.result);
}

const GENRE_ALIASES: Record<string, string[]> = {
  "Science Fiction": ["Sci-fi"],
  "Science-Fiction": ["Sci-fi"],
  "Sci-Fi": ["Sci-fi"],
  "Sci-Fi & Fantasy": ["Sci-fi", "Fantasy"],
  "Action & Adventure": ["Action", "Adventure"],
  "War & Politics": ["War"],
};

/** Providers spell genres differently; one spelling keeps filters and charts whole. */
export function normalizeGenres(genres: string[]): string[] {
  return [...new Set(genres.flatMap((genre) => GENRE_ALIASES[genre] ?? [genre]))];
}

export async function fetchDetails(ref: ExternalRef): Promise<TitleDetails> {
  const details = await providers[ref.provider].details(ref);
  return {
    ...details,
    genres: normalizeGenres(details.genres),
    accent: details.accent ?? (await posterAccent(details.posterUrl)),
  };
}

export interface Shelf {
  title: string;
  results: SearchResult[];
}

export async function trendingShelves(): Promise<Shelf[]> {
  const [screen, japan] = await Promise.allSettled([
    env.tmdbToken ? tmdb.trending() : Promise.resolve([]),
    anilist.trending(),
  ]);
  const shelves: Shelf[] = [];
  if (screen.status === "fulfilled") shelves.push({ title: "Trending movies and shows", results: screen.value });
  if (japan.status === "fulfilled") {
    shelves.push({ title: "Trending anime", results: japan.value.anime });
    shelves.push({ title: "Trending manga", results: japan.value.manga });
  }
  return shelves.filter((shelf) => shelf.results.length > 0);
}
