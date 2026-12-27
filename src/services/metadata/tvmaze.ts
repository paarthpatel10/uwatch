import "server-only";
import { fetchJson, toPlainText, yearOf } from "./http";
import type { MetadataProvider, SearchResult, TitleDetails } from "./types";

/** Keyless source for TV shows, used until a TMDB token is configured. */
interface Show {
  id: number;
  name: string;
  premiered: string | null;
  status: string;
  genres: string[];
  runtime: number | null;
  averageRuntime: number | null;
  summary: string | null;
  image: { medium: string; original: string } | null;
  externals: { imdb: string | null };
  _embedded?: {
    seasons?: { number: number; name: string }[];
    episodes?: { season: number; airdate: string }[];
    images?: { type: string | null; main: boolean; resolutions: { original?: { url: string } } }[];
  };
}

const API = "https://api.tvmaze.com";

function toResult(show: Show): SearchResult {
  return {
    ref: { provider: "tvmaze", medium: "television", id: show.id },
    title: show.name,
    originalTitle: null,
    year: yearOf(show.premiered),
    medium: "television",
    format: "series",
    posterUrl: show.image?.original ?? null,
    overview: toPlainText(show.summary),
  };
}

export function toDetails(show: Show, today: string): TitleDetails {
  const aired = new Map<number, number>();
  for (const episode of show._embedded?.episodes ?? []) {
    if (episode.airdate && episode.airdate <= today) aired.set(episode.season, (aired.get(episode.season) ?? 0) + 1);
  }
  const names = new Map(show._embedded?.seasons?.map((s) => [s.number, s.name || null]));
  const backdrop = show._embedded?.images?.find((i) => i.type === "background" && i.resolutions.original);
  return {
    title: show.name,
    originalTitle: null,
    overview: toPlainText(show.summary),
    posterUrl: show.image?.original ?? null,
    backdropUrl: backdrop?.resolutions.original?.url ?? null,
    accent: null,
    releaseDate: show.premiered,
    releaseStatus: show.status === "Ended" ? "finished" : show.status === "Running" ? "ongoing" : "upcoming",
    genres: show.genres,
    medium: "television",
    format: "series",
    runtimeMinutes: show.averageRuntime ?? show.runtime,
    totalUnits: [...aired.values()].reduce((a, b) => a + b, 0) || null,
    tmdbId: null,
    anilistId: null,
    malId: null,
    tvmazeId: show.id,
    imdbId: show.externals.imdb,
    seasons: [...aired]
      .sort(([a], [b]) => a - b)
      .map(([number, episodeCount]) => ({ number, name: names.get(number) ?? null, episodeCount })),
  };
}

export const tvmaze: MetadataProvider = {
  async search(query) {
    const hits = await fetchJson<{ show: Show }[]>("TVMaze", `${API}/search/shows?q=${encodeURIComponent(query)}`);
    // Anime comes from AniList; listing it here too would create duplicates.
    return hits.filter((hit) => !hit.show.genres.includes("Anime")).map((hit) => toResult(hit.show));
  },
  async details(ref) {
    const embeds = ["seasons", "episodes", "images"].map((e) => `embed[]=${e}`).join("&");
    const show = await fetchJson<Show>("TVMaze", `${API}/shows/${ref.id}?${embeds}`);
    return toDetails(show, new Date().toISOString().slice(0, 10));
  },
};
