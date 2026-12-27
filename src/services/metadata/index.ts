import "server-only";
import { env } from "@/config/env";
import type { Medium } from "@/domain/media";
import { posterAccent } from "./accent";
import { anilist } from "./anilist";
import { ProviderError, simplify, yearOf } from "./http";
import { tmdb } from "./tmdb";
import { tvmaze } from "./tvmaze";
import type { ExternalRef, MetadataProvider, SearchOutcome, SearchResult, TitleDetails } from "./types";

const providers: Record<ExternalRef["provider"], MetadataProvider> = { tmdb, anilist, tvmaze };

export const MOVIE_SEARCH_NOTICE = "Movie search needs a free TMDB key. You can still add movies by hand.";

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

/** Details for a MyAnimeList list, keyed by its own ids. Titles AniList doesn't have are absent. */
export async function fetchByMalIds(medium: Medium, malIds: number[]): Promise<Map<number, TitleDetails>> {
  const found = await anilist.byMalIds(medium, malIds);
  return new Map(found.flatMap((d) => (d.malId ? [[d.malId, { ...d, genres: normalizeGenres(d.genres) }]] : [])));
}

async function inPool<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index]!);
    }
  };
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, worker));
  return results;
}

export interface ImdbTitle {
  imdbId: string;
  title: string;
  year: number | null;
  film: boolean;
  animated: boolean;
}

/** TMDB's IMDb links are typed in by volunteers, and a few point at the wrong title. */
export function isSameTitle(wanted: ImdbTitle, found: TitleDetails): boolean {
  const name = simplify(wanted.title);
  const alike = [found.title, found.originalTitle].map(simplify).some((t) => t !== "" && (t.includes(name) || name.includes(t)));
  const year = yearOf(found.releaseDate);
  return alike || wanted.year === null || year === null || Math.abs(year - wanted.year) <= 1;
}

/** Details by IMDb id. Anime is handed to AniList, so it matches what a MyAnimeList import creates. */
export async function fetchByImdbIds(titles: ImdbTitle[]): Promise<Map<string, TitleDetails>> {
  const hits = await inPool(titles, 12, async (wanted) => {
    const hit = await tmdb.byImdbId(wanted.imdbId);
    if (!hit || !isSameTitle(wanted, hit.details)) return null;
    if (hit.anime) return hit;
    return { ...hit, details: { ...hit.details, accent: await posterAccent(hit.details.posterUrl) } };
  });
  const askAniList = titles.flatMap((wanted, index) => {
    const hit = hits[index];
    if (hit?.anime) {
      const { title, originalTitle, releaseDate, medium } = hit.details;
      return [{ index, hint: { title, originalTitle, year: yearOf(releaseDate), film: medium === "film" } }];
    }
    if (hit || !wanted.animated) return [];
    return [{ index, hint: { title: wanted.title, originalTitle: null, year: wanted.year, film: wanted.film, unsure: true } }];
  });
  const matches = await anilist.matchAnime(askAniList.map(({ hint }) => hint));
  const anime = new Map(askAniList.map(({ index }, n) => [index, matches[n]]));
  return new Map(
    titles.flatMap(({ imdbId }, index) => {
      const details = anime.get(index) ?? hits[index]?.details;
      return details ? [[imdbId, { ...details, genres: normalizeGenres(details.genres) }] as const] : [];
    }),
  );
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
