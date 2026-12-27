import type { Format, Medium, ReleaseStatus } from "@/domain/media";

export const PROVIDERS = ["tmdb", "anilist", "tvmaze"] as const;
export type Provider = (typeof PROVIDERS)[number];

export const PROVIDER_NAMES: Record<Provider, string> = { tmdb: "TMDB", anilist: "AniList", tvmaze: "TVMaze" };

export interface ExternalRef {
  provider: Provider;
  medium: Medium;
  id: number;
}

export interface SearchResult {
  ref: ExternalRef;
  title: string;
  originalTitle: string | null;
  year: number | null;
  medium: Medium;
  format: Format;
  posterUrl: string | null;
  overview: string | null;
}

export interface TitleDetails {
  title: string;
  originalTitle: string | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  accent: string | null;
  releaseDate: string | null;
  releaseStatus: ReleaseStatus | null;
  genres: string[];
  medium: Medium;
  format: Format;
  runtimeMinutes: number | null;
  totalUnits: number | null;
  tmdbId: number | null;
  anilistId: number | null;
  malId: number | null;
  tvmazeId: number | null;
  imdbId: string | null;
  seasons: { number: number; name: string | null; episodeCount: number | null }[];
}

export interface SearchOutcome {
  results: SearchResult[];
  /** Plain-language reasons why some results may be missing. */
  notices: string[];
}

export interface MetadataProvider {
  search(query: string, medium: Medium | null): Promise<SearchResult[]>;
  details(ref: ExternalRef): Promise<TitleDetails>;
}
