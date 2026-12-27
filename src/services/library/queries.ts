import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { cache } from "react";
import { getDb, type Database } from "@/db/client";
import { media, mediaSeasons, userLibrary, type LibraryRow, type MediaRow } from "@/db/schema";
import { percentComplete, totalUnits, unitsFromPosition, type Season } from "@/domain/progress";
import type { Medium } from "@/domain/media";
import type { ExternalRef, SearchResult } from "@/services/metadata/types";
import type { LibraryItem } from "./types";

export function toItem(m: MediaRow, entry: LibraryRow, seasons: Season[]): LibraryItem {
  const position = { season: entry.currentSeason, episode: entry.currentEpisode };
  const shape = { medium: m.medium, format: m.format, totalUnits: m.totalUnits, releaseStatus: m.releaseStatus, seasons };
  return {
    mediaId: m.id,
    title: m.title,
    originalTitle: m.originalTitle,
    overview: m.overview,
    posterUrl: m.posterUrl,
    backdropUrl: m.backdropUrl,
    accent: m.accent,
    releaseDate: m.releaseDate,
    year: m.releaseDate ? Number(m.releaseDate.slice(0, 4)) : null,
    genres: m.genres,
    runtimeMinutes: m.runtimeMinutes,
    ...shape,
    status: entry.status,
    rating: entry.rating,
    position,
    units: unitsFromPosition(shape, position),
    total: totalUnits(shape),
    percent: percentComplete(shape, position),
    rewatchCount: entry.rewatchCount,
    priority: entry.priority,
    notes: entry.notes,
    review: entry.review,
    reviewedAt: entry.reviewedAt,
    startedAt: entry.startedAt,
    completedAt: entry.completedAt,
    lastWatchedAt: entry.lastWatchedAt,
    addedAt: entry.createdAt,
    isSample: entry.isSample,
    isManual: m.createdBy !== null,
  };
}

export async function loadItems(db: Database, userId: string, mediaId?: string): Promise<LibraryItem[]> {
  const rows = await db
    .select({ media, entry: userLibrary })
    .from(userLibrary)
    .innerJoin(media, eq(media.id, userLibrary.mediaId))
    .where(and(eq(userLibrary.userId, userId), mediaId ? eq(userLibrary.mediaId, mediaId) : undefined));
  if (rows.length === 0) return [];

  const seasons = await db
    .select()
    .from(mediaSeasons)
    .where(inArray(mediaSeasons.mediaId, rows.map((row) => row.media.id)))
    .orderBy(asc(mediaSeasons.number));
  const byMedia = new Map<string, Season[]>();
  for (const { mediaId: id, number, episodeCount } of seasons) {
    byMedia.set(id, [...(byMedia.get(id) ?? []), { number, episodeCount }]);
  }
  return rows.map((row) => toItem(row.media, row.entry, byMedia.get(row.media.id) ?? []));
}

/** The whole library in one read, shared by everything rendered in a request. */
export const getLibrary = cache(async (userId: string) => loadItems(await getDb(), userId));

export const getItem = cache(async (userId: string, mediaId: string) => {
  const [item] = await loadItems(await getDb(), userId, mediaId);
  return item ?? null;
});

export const refKey = (ref: ExternalRef) => `${ref.provider}:${ref.medium}:${ref.id}`;

/** Recognises a title that was added from one provider and is now found through another. */
export const titleKey = (medium: Medium, title: string, year: number | null) =>
  `${medium}:${title.trim().toLowerCase()}:${year ?? ""}`;

/** Which provider results this person already has, so search can say so. */
export async function getLibraryRefs(userId: string): Promise<Map<string, string>> {
  const rows = await (await getDb())
    .select({
      id: media.id,
      medium: media.medium,
      title: media.title,
      released: media.releaseDate,
      tmdb: media.tmdbId,
      anilist: media.anilistId,
      tvmaze: media.tvmazeId,
    })
    .from(userLibrary)
    .innerJoin(media, eq(media.id, userLibrary.mediaId))
    .where(eq(userLibrary.userId, userId));
  const refs = new Map<string, string>();
  for (const { id, medium, title, released, ...ids } of rows) {
    refs.set(titleKey(medium, title, released ? Number(released.slice(0, 4)) : null), id);
    for (const provider of ["tmdb", "anilist", "tvmaze"] as const) {
      const external = ids[provider];
      if (external) refs.set(refKey({ provider, medium, id: external }), id);
    }
  }
  return refs;
}

export const findInLibrary = (refs: Map<string, string>, result: SearchResult) =>
  refs.get(refKey(result.ref)) ?? refs.get(titleKey(result.medium, result.title, result.year));
