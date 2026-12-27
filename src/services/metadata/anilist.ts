import "server-only";
import type { Format, Medium, ReleaseStatus } from "@/domain/media";
import { ProviderError, fetchJson, toPlainText, simplify } from "./http";
import type { MetadataProvider, SearchResult, TitleDetails } from "./types";

interface AniListMedia {
  id: number;
  idMal: number | null;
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
  id idMal type format status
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

async function query<T>(source: string, variables: Record<string, unknown>, revalidate?: number, patience?: number): Promise<T> {
  const body = await fetchJson<{ data: T | null }>("AniList", "https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: source, variables }),
    revalidate,
    patience,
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
    malId: m.idMal,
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

/** Most entries AniList returns in one page. */
const PAGE = 50;
/** Fewer ids than a page holds, because one MyAnimeList id can bring back several entries. */
const IDS_PER_PAGE = 40;

/** What two names have in common, in whole words: "Show 1st Part" and "Show 2nd Part" give "Show". */
function sharedName(a: string, b: string): string {
  const [x, y] = [a.split(" "), b.split(" ")];
  const end = x.findIndex((word, index) => word !== y[index]);
  return end < 0 ? a : x.slice(0, end).join(" ").replace(/[\s:–-]+$/, "");
}

/** AniList splits some shows that MyAnimeList counts as one. Joins them back, earliest part first. */
export function joinParts(parts: TitleDetails[]): TitleDetails[] {
  const byMalId = new Map<number | null, TitleDetails>();
  const inOrder = [...parts].sort((a, b) => (a.releaseDate ?? "9999").localeCompare(b.releaseDate ?? "9999"));
  for (const part of inOrder) {
    const whole = byMalId.get(part.malId);
    if (!whole) {
      byMalId.set(part.malId, part);
      continue;
    }
    byMalId.set(part.malId, {
      ...whole,
      title: sharedName(whole.title, part.title) || whole.title,
      totalUnits: whole.totalUnits !== null && part.totalUnits !== null ? whole.totalUnits + part.totalUnits : null,
    });
  }
  return [...byMalId.values()];
}

export interface AnimeHint {
  title: string;
  originalTitle: string | null;
  year: number | null;
  film: boolean;
  /** Set when the hint may not be anime at all, so a matching year alone proves nothing. */
  unsure?: boolean;
}

/** The entry a hint is about: same kind, and the same name or the same year. */
function pick(hint: AnimeHint, candidates: AniListMedia[]): AniListMedia | null {
  const names = [simplify(hint.title), simplify(hint.originalTitle)].filter(Boolean);
  const sameKind = candidates.filter((c) => (formatOf(c) === "movie") === hint.film);
  const named = sameKind.filter((c) => [c.title.english, c.title.romaji, c.title.native].some((t) => names.includes(simplify(t))));
  const near = (c: AniListMedia) => hint.year !== null && c.startDate.year !== null && Math.abs(c.startDate.year - hint.year) <= 1;
  if (hint.unsure) {
    // AniList splits long shows into parts ("… 1st Stage"), so the name may carry on past the hint's.
    const starts = (c: AniListMedia) => [c.title.english, c.title.romaji].some((t) => names.some((name) => simplify(t).startsWith(name)));
    return named.find(near) ?? sameKind.find((c) => near(c) && starts(c)) ?? null;
  }
  return named.find(near) ?? named[0] ?? sameKind.find(near) ?? null;
}

interface AniListProvider extends MetadataProvider {
  /** Finds anime that another site described; results line up with the hints. */
  matchAnime(hints: AnimeHint[]): Promise<(TitleDetails | null)[]>;
  trending(): Promise<Record<"anime" | "manga", SearchResult[]>>;
  byMalIds(medium: Medium, malIds: number[]): Promise<TitleDetails[]>;
}

export const anilist: AniListProvider = {
  async matchAnime(hints) {
    const matched: (TitleDetails | null)[] = [];
    for (let i = 0; i < hints.length; i += 10) {
      const batch = hints.slice(i, i + 10);
      const signature = batch.map((_, n) => `$q${n}: String`).join(", ");
      const parts = batch.map((_, n) => `m${n}: Page(perPage: 6) { media(search: $q${n}, type: ANIME) { ${FIELDS} } }`);
      const data = await query<Record<string, { media: AniListMedia[] }>>(
        `query (${signature}) { ${parts.join("\n")} }`,
        Object.fromEntries(batch.map((hint, n) => [`q${n}`, hint.title])),
        24 * 3600,
        2,
      );
      for (const [n, hint] of batch.entries()) {
        const best = pick(hint, data[`m${n}`]?.media ?? []);
        matched.push(best && toDetails(best));
      }
    }
    return matched;
  },

  /** One request per 40 titles, two at a time, to stay well inside AniList's 30 a minute. */
  async byMalIds(medium, malIds) {
    const type = medium === "manga" ? "MANGA" : "ANIME";
    const source = `query ($ids: [Int]) { Page(perPage: ${PAGE}) { media(idMal_in: $ids, type: ${type}) { ${FIELDS} } } }`;
    const pages: number[][] = [];
    for (let i = 0; i < malIds.length; i += IDS_PER_PAGE) pages.push(malIds.slice(i, i + IDS_PER_PAGE));
    const found: TitleDetails[] = [];
    for (let i = 0; i < pages.length; i += 2) {
      const batch = await Promise.all(
        pages.slice(i, i + 2).map((ids) => query<{ Page: { media: AniListMedia[] } }>(source, { ids }, 24 * 3600, 2)),
      );
      found.push(...batch.flatMap((data) => data.Page.media.map(toDetails)));
    }
    return joinParts(found);
  },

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
