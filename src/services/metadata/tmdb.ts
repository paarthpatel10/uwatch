import "server-only";
import { env } from "@/config/env";
import type { Medium, ReleaseStatus } from "@/domain/media";
import { ProviderError, fetchJson, yearOf } from "./http";
import type { MetadataProvider, SearchResult, TitleDetails } from "./types";

interface TmdbListItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  original_language?: string;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  release_date?: string;
  first_air_date?: string;
  poster_path: string | null;
  overview?: string;
}

interface TmdbDetails extends TmdbListItem {
  backdrop_path: string | null;
  status?: string;
  genres: { id: number; name: string }[];
  runtime?: number | null;
  episode_run_time?: number[];
  number_of_episodes?: number;
  imdb_id?: string | null;
  external_ids?: { imdb_id?: string | null };
  seasons?: { season_number: number; name: string; episode_count: number }[];
}

const ANIMATION = 16;
const image = (path: string | null, size: string) => (path ? `https://image.tmdb.org/t/p/${size}${path}` : null);

function get<T>(path: string, params: Record<string, string> = {}, patience?: number): Promise<T> {
  const token = env.tmdbToken;
  if (!token) throw new ProviderError("TMDB", 401);
  const search = new URLSearchParams(params);
  return fetchJson<T>("TMDB", `https://api.themoviedb.org/3${path}?${search}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    patience,
  });
}

function titlesOf(item: TmdbListItem) {
  const title = item.title ?? item.name ?? "Untitled";
  const original = item.original_title ?? item.original_name ?? null;
  return { title, originalTitle: original !== title ? original : null };
}

function toResult(item: TmdbListItem, medium: Medium): SearchResult {
  return {
    ref: { provider: "tmdb", medium, id: item.id },
    ...titlesOf(item),
    year: yearOf(item.release_date ?? item.first_air_date),
    medium,
    format: medium === "film" ? "movie" : "series",
    posterUrl: image(item.poster_path, "w500"),
    overview: item.overview || null,
  };
}

/** Japanese animation is AniList's job; listing it twice would create duplicates. */
const isAnime = (item: TmdbListItem) =>
  item.original_language === "ja" && (item.genre_ids ?? item.genres?.map((g) => g.id) ?? []).includes(ANIMATION);

const mediumOf = (item: TmdbListItem): Medium | null =>
  item.media_type === "movie" ? "film" : item.media_type === "tv" ? "television" : null;

function collect(items: TmdbListItem[]): SearchResult[] {
  return items.flatMap((item) => {
    const medium = mediumOf(item);
    return medium && !isAnime(item) ? [toResult(item, medium)] : [];
  });
}

function releaseStatusOf(status: string | undefined): ReleaseStatus | null {
  if (!status) return null;
  if (["Released", "Ended", "Canceled"].includes(status)) return "finished";
  return status === "Returning Series" ? "ongoing" : "upcoming";
}

export function toDetails(item: TmdbDetails, medium: Medium): TitleDetails {
  const film = medium === "film";
  return {
    ...titlesOf(item),
    overview: item.overview || null,
    posterUrl: image(item.poster_path, "w500"),
    backdropUrl: image(item.backdrop_path, "w1280"),
    accent: null,
    releaseDate: (film ? item.release_date : item.first_air_date) || null,
    releaseStatus: releaseStatusOf(item.status),
    genres: item.genres.map((g) => g.name),
    medium,
    format: film ? "movie" : "series",
    runtimeMinutes: (film ? item.runtime : item.episode_run_time?.[0]) || null,
    totalUnits: film ? null : (item.number_of_episodes ?? null),
    tmdbId: item.id,
    anilistId: null,
    malId: null,
    tvmazeId: null,
    imdbId: item.imdb_id || item.external_ids?.imdb_id || null,
    // Season 0 is TMDB's bucket for extras, and announced seasons have no episodes yet.
    seasons: (item.seasons ?? [])
      .filter((s) => s.season_number > 0 && s.episode_count > 0)
      .map((s) => ({ number: s.season_number, name: s.name, episodeCount: s.episode_count })),
  };
}

interface TmdbProvider extends MetadataProvider {
  trending(): Promise<SearchResult[]>;
  byImdbId(imdbId: string): Promise<{ details: TitleDetails; anime: boolean } | null>;
}

export const tmdb: TmdbProvider = {
  /** Null when TMDB doesn't know the id. */
  async byImdbId(imdbId) {
    const found = await get<{ movie_results: TmdbListItem[]; tv_results: TmdbListItem[] }>(
      `/find/${imdbId}`,
      { external_source: "imdb_id" },
      2,
    );
    const film = found.movie_results[0];
    const show = found.tv_results[0];
    if (!film && !show) return null;
    const medium: Medium = film ? "film" : "television";
    const item = await get<TmdbDetails>(`/${film ? "movie" : "tv"}/${(film ?? show)!.id}`, { append_to_response: "external_ids" }, 2);
    return { details: { ...toDetails(item, medium), imdbId }, anime: isAnime(item) };
  },

  async search(query, medium) {
    if (medium) {
      const path = medium === "film" ? "/search/movie" : "/search/tv";
      const data = await get<{ results: TmdbListItem[] }>(path, { query, include_adult: "false" });
      return data.results.filter((item) => !isAnime(item)).map((item) => toResult(item, medium));
    }
    return collect((await get<{ results: TmdbListItem[] }>("/search/multi", { query, include_adult: "false" })).results);
  },

  async details(ref) {
    const kind = ref.medium === "film" ? "movie" : "tv";
    return toDetails(await get<TmdbDetails>(`/${kind}/${ref.id}`, { append_to_response: "external_ids" }), ref.medium);
  },

  async trending() {
    return collect((await get<{ results: TmdbListItem[] }>("/trending/all/week")).results);
  },
};
