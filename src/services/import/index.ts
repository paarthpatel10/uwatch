import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { getDb, type Database } from "@/db/client";
import { media, userLibrary, watchHistory } from "@/db/schema";
import { accentFor } from "@/domain/manual-title";
import { positionFromUnits, totalUnits } from "@/domain/progress";
import { fromDay, insertMedia, upsertMedia } from "@/services/library/commands";
import type { TitleDetails } from "@/services/metadata/types";
import type { ImportEntry } from "./types";

export interface ImportResult {
  added: number;
  updated: number;
  /** Already in the library and left alone. */
  kept: number;
  /** Saved with only what the file says, because no provider lists them. */
  unmatched: string[];
}

export type Lookup = (entries: ImportEntry[]) => Promise<Map<string, TitleDetails>>;

const fromFile = (entry: ImportEntry): TitleDetails => ({
  title: entry.title,
  originalTitle: null,
  overview: null,
  posterUrl: null,
  backdropUrl: null,
  accent: accentFor(entry.title),
  releaseDate: entry.year ? `${entry.year}-01-01` : null,
  releaseStatus: null,
  genres: entry.genres,
  medium: entry.medium,
  format: entry.format,
  runtimeMinutes: entry.runtimeMinutes,
  totalUnits: entry.totalUnits,
  tmdbId: null,
  anilistId: null,
  malId: entry.malId,
  tvmazeId: null,
  imdbId: null,
  seasons: [],
});

/** A site that counts fewer episodes than someone has watched is wrong about the total, not them. */
function roomFor(entry: ImportEntry, details: TitleDetails): TitleDetails {
  const total = totalUnits(details);
  if (details.format === "movie" || total === null || entry.units <= total || entry.status === "completed") return details;
  return { ...details, totalUnits: entry.totalUnits !== null && entry.totalUnits >= entry.units ? entry.totalUnits : null };
}

function trackingFrom(entry: ImportEntry, details: TitleDetails) {
  const total = totalUnits(details);
  const position = positionFromUnits(details, entry.status === "completed" && total !== null ? total : entry.units);
  const completedAt = entry.completedOn ? fromDay(entry.completedOn) : null;
  return {
    status: entry.status,
    currentSeason: position.season,
    currentEpisode: position.episode,
    rewatchCount: entry.rewatchCount,
    startedAt: entry.startedOn ? fromDay(entry.startedOn) : null,
    completedAt,
    lastWatchedAt: completedAt,
  };
}

/**
 * All or nothing: titles are looked up first, then saved in one transaction.
 * Only dated finishes enter the history. An undated one still counts as finished,
 * but pretending it happened today would wreck the statistics.
 */
export async function importEntries(
  userId: string,
  entries: ImportEntry[],
  { updateExisting, lookup }: { updateExisting: boolean; lookup: Lookup },
  database?: Database,
): Promise<ImportResult> {
  const found = await lookup(entries);
  const result: ImportResult = { added: 0, updated: 0, kept: 0, unmatched: [] };
  const now = Date.now();

  await (database ?? (await getDb())).transaction(async (tx) => {
    for (const [index, entry] of entries.entries()) {
      const hit = found.get(entry.key);
      const match = hit && roomFor(entry, hit);
      const details = match ?? fromFile(entry);
      const mediaId = match ? await upsertMedia(tx, match) : await ownUnmatched(tx, userId, details);
      const mine = and(eq(userLibrary.userId, userId), eq(userLibrary.mediaId, mediaId));
      const [existing] = await tx.select().from(userLibrary).where(mine);

      if (existing && !existing.isSample && !updateExisting) {
        result.kept += 1;
        continue;
      }
      if (!match) result.unmatched.push(entry.title);

      const tracking = trackingFrom(entry, details);
      if (existing && !existing.isSample && !entry.progressKnown && existing.status !== "planned") {
        // A rating alone says nothing about where someone is up to, so it only sets the score.
        await tx
          .update(userLibrary)
          .set({ rating: entry.rating ?? existing.rating, updatedAt: new Date() })
          .where(mine);
        result.updated += 1;
        continue;
      }
      if (existing && !existing.isSample) {
        await tx
          .update(userLibrary)
          .set({
            ...tracking,
            // A gap in the file never erases something recorded here.
            rating: entry.rating ?? existing.rating,
            startedAt: tracking.startedAt ?? existing.startedAt,
            completedAt: tracking.completedAt ?? (entry.status === "completed" ? existing.completedAt : null),
            lastWatchedAt: tracking.lastWatchedAt ?? existing.lastWatchedAt,
            rewatchCount: Math.max(entry.rewatchCount, existing.rewatchCount),
            notes: existing.notes ?? entry.notes,
            updatedAt: new Date(),
          })
          .where(mine);
        result.updated += 1;
      } else {
        // Sample rows carry invented history; the real entry replaces them completely.
        if (existing) await tx.delete(userLibrary).where(mine);
        await tx.insert(userLibrary).values({
          userId,
          mediaId,
          ...tracking,
          rating: entry.rating,
          priority: entry.priority,
          notes: entry.notes,
          review: existing?.review ?? null,
          reviewedAt: existing?.reviewedAt ?? null,
          // Keeps "recently added" in the file's order instead of an arbitrary one.
          createdAt: new Date(now - index),
        });
        result.added += 1;
      }
      if (tracking.completedAt) await recordFinish(tx, userId, mediaId, tracking.completedAt, totalUnits(details) ?? entry.units);
    }
  });
  return result;
}

async function ownUnmatched(tx: Database, userId: string, details: TitleDetails) {
  const year = details.releaseDate?.slice(0, 4) ?? null;
  const [own] = await tx
    .select({ id: media.id })
    .from(media)
    .where(
      and(
        eq(media.createdBy, userId),
        eq(media.medium, details.medium),
        sql`lower(${media.title}) = lower(${details.title})`,
        sql`to_char(${media.releaseDate}, 'YYYY') is not distinct from ${year}::text`,
      ),
    );
  return own?.id ?? insertMedia(tx, details, userId);
}

async function recordFinish(tx: Database, userId: string, mediaId: string, date: Date, units: number) {
  const mine = and(eq(watchHistory.userId, userId), eq(watchHistory.mediaId, mediaId));
  const [known] = await tx
    .select({ id: watchHistory.id })
    .from(watchHistory)
    .where(and(mine, eq(watchHistory.activityType, "completed")))
    .limit(1);
  if (known) return;
  await tx.insert(watchHistory).values({ userId, mediaId, activityType: "completed", units, activityDate: date });
}
