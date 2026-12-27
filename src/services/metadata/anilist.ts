import "server-only";
import type { Format, Medium, ReleaseStatus } from "@/domain/media";
import { ProviderError, fetchJson, toPlainText } from "./http";
import type { MetadataProvider, SearchResult, TitleDetails } from "./types";

interface AniListMedia {
  id: number;
  type: "ANIME" | "MANGA";
  format: string | null;
  status: string | null;
  title: { romaji: string | null; english: string | null; native: string | null };
  description: string | null;
  startDate: { year: number | null; month: number | null; day: number | null };
  episodes: number | null;
  chapters: number | null;
  duration: number | null;
  genres: string[] | null;
  coverImage: { extraLarge: string | null; color: string | null } | null;
  bannerImage: string | null;
}

const FIELDS = `
  id type format status
  title { romaji english native }
  description(asHtml: false)
  startDate { year month day }
  episodes chapters duration genres
  coverImage { extraLarge color }
  bannerImage
`;

const LISTS = {
  anime: `(type: ANIME, isAdult: false, format_not_in: [MUSIC], ARGS) { ${FIELDS} }`,
  manga: `(type: MANGA, isAdult: false, format_not_in: [NOVEL], ARGS) { ${FIELDS} }`,
};

async function query<T>(source: string, variables: Record<string, unknown>, revalidate?: number): Promise<T> {
  const body = await fetchJson<{ data: T | null }>("AniList", "https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: source, variables }),
    revalidate,
  });
  if (!body.data) throw new ProviderError("AniList", null);
  return body.data;
}

function mediumOf(m: AniListMedia): Medium {
  return m.type === "MANGA" ? "manga" : "anime";
}

function formatOf(m: AniListMedia): Format {
  if (m.format === "MOVIE") return "movie";
  if (m.format === "SPECIAL" || m.format === "OVA" || m.format === "ONE_SHOT") return "special";
  return "series";
}

function releaseStatusOf(status: string | null): ReleaseStatus | null {
  if (status === "RELEASING" || status === "HIATUS") return "ongoing";
  if (status === "FINISHED" || status === "CANCELLED") return "finished";
  return status === "NOT_YET_RELEASED" ? "upcoming" : null;
}

function titlesOf(m: AniListMedia) {
  const title = m.title.english ?? m.title.romaji ?? m.title.native ?? "Untitled";
  const original = m.title.native ?? m.title.romaji;
  return { title, originalTitle: original && original !== title ? original : null };
}

function toResult(m: AniListMedia): SearchResult {
  return {
    ref: { provider: "anilist", medium: mediumOf(m), id: m.id },
    ...titlesOf(m),
    year: m.startDate.year,
    medium: mediumOf(m),
    format: formatOf(m),
    posterUrl: m.coverImage?.extraLarge ?? null,
    overview: toPlainText(m.description),
  };
}

export function toDetails(m: AniListMedia): TitleDetails {
  const { year, month, day } = m.startDate;
  const pad = (n: number | null) => String(n ?? 1).padStart(2, "0");
  return {
    ...titlesOf(m),
    overview: toPlainText(m.description),
    posterUrl: m.coverImage?.extraLarge ?? null,
    backdropUrl: m.bannerImage,
    accent: m.coverImage?.color ?? null,
    releaseDate: year ? `${year}-${pad(month)}-${pad(day)}` : null,
    releaseStatus: releaseStatusOf(m.status),
    genres: m.genres ?? [],
    medium: mediumOf(m),
    format: formatOf(m),
    runtimeMinutes: m.duration,
    totalUnits: m.type === "MANGA" ? m.chapters : m.episodes,
    tmdbId: null,
    anilistId: m.id,
    tvmazeId: null,
    imdbId: null,
    seasons: [],
  };
}

function listQuery(mediums: Medium[], args: string, signature: string, perPage: number) {
  const parts = (["anime", "manga"] as const)
    .filter((m) => mediums.includes(m))
    .map((m) => `${m}: Page(perPage: ${perPage}) { media${LISTS[m].replace("ARGS", args)} }`);
  return `query ${signature} { ${parts.join("\n")} }`;
}

type ListResponse = Partial<Record<"anime" | "manga", { media: AniListMedia[] }>>;

export const anilist: MetadataProvider & { trending(): Promise<Record<"anime" | "manga", SearchResult[]>> } = {
  async search(text, medium) {
    const mediums: Medium[] = medium ? [medium] : ["anime", "manga"];
    const source = listQuery(mediums, "search: $search, sort: SEARCH_MATCH", "($search: String)", 12);
    const data = await query<ListResponse>(source, { search: text });
    return [...(data.anime?.media ?? []), ...(data.manga?.media ?? [])].map(toResult);
  },

  async details(ref) {
    const data = await query<{ Media: AniListMedia | null }>(
      `query ($id: Int) { Media(id: $id) { ${FIELDS} } }`,
      { id: ref.id },
    );
    if (!data.Media) throw new ProviderError("AniList", 404);
    return toDetails(data.Media);
  },

  async trending() {
    const data = await query<ListResponse>(listQuery(["anime", "manga"], "sort: TRENDING_DESC", "", 14), {}, 6 * 3600);
    return { anime: (data.anime?.media ?? []).map(toResult), manga: (data.manga?.media ?? []).map(toResult) };
  },
};
