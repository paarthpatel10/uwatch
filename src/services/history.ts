import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { getDb, type Database } from "@/db/client";
import { media, watchHistory } from "@/db/schema";
import type { ActivityType, Format, Medium } from "@/domain/media";
import type { ActivityEvent } from "@/domain/transitions";

/** Tapping through a few episodes in one evening should read as one entry. */
const SAME_SITTING_MS = 6 * 60 * 60 * 1000;

export interface Activity {
  id: string;
  mediaId: string;
  title: string;
  medium: Medium;
  format: Format;
  posterUrl: string | null;
  accent: string | null;
  type: ActivityType;
  season: number | null;
  episode: number | null;
  units: number;
  date: Date;
}

export async function recordEvents(db: Database, userId: string, mediaId: string, events: ActivityEvent[], now: Date) {
  for (const item of events) {
    if (item.type === "progress") {
      const [last] = await db
        .select()
        .from(watchHistory)
        .where(and(eq(watchHistory.userId, userId), eq(watchHistory.mediaId, mediaId)))
        .orderBy(desc(watchHistory.activityDate))
        .limit(1);
      if (last?.activityType === "progress" && now.getTime() - last.activityDate.getTime() < SAME_SITTING_MS) {
        await db
          .update(watchHistory)
          .set({
            units: last.units + item.units,
            seasonNumber: item.season,
            episodeNumber: item.episode,
            activityDate: now,
          })
          .where(eq(watchHistory.id, last.id));
        continue;
      }
    }
    await db.insert(watchHistory).values({
      userId,
      mediaId,
      activityType: item.type,
      units: item.units,
      seasonNumber: item.season,
      episodeNumber: item.episode,
      activityDate: now,
    });
  }
}

/** Takes mistaken units back off the newest entries, so statistics stay honest. */
export async function retractUnits(db: Database, userId: string, mediaId: string, units: number) {
  if (units <= 0) return;
  const rows = await db
    .select()
    .from(watchHistory)
    .where(and(eq(watchHistory.userId, userId), eq(watchHistory.mediaId, mediaId), gte(watchHistory.units, 1)))
    .orderBy(desc(watchHistory.activityDate));
  let left = units;
  for (const row of rows) {
    if (left <= 0) break;
    const taken = Math.min(left, row.units);
    left -= taken;
    if (taken === row.units) await db.delete(watchHistory).where(eq(watchHistory.id, row.id));
    else await db.update(watchHistory).set({ units: row.units - taken }).where(eq(watchHistory.id, row.id));
  }
}

/**
 * Moves the most recent finish to another day, so statistics follow the corrected date.
 * Imported titles may have been finished on an unknown day; they join the history here.
 */
export async function moveCompletion(db: Database, userId: string, mediaId: string, date: Date, units: number) {
  const [last] = await db
    .select({ id: watchHistory.id })
    .from(watchHistory)
    .where(
      and(
        eq(watchHistory.userId, userId),
        eq(watchHistory.mediaId, mediaId),
        eq(watchHistory.activityType, "completed"),
      ),
    )
    .orderBy(desc(watchHistory.activityDate))
    .limit(1);
  if (last) await db.update(watchHistory).set({ activityDate: date }).where(eq(watchHistory.id, last.id));
  else await db.insert(watchHistory).values({ userId, mediaId, activityType: "completed", units, activityDate: date });
}

export async function getActivity(
  userId: string,
  { mediaId, limit = 50, offset = 0 }: { mediaId?: string; limit?: number; offset?: number } = {},
): Promise<Activity[]> {
  const db = await getDb();
  return db
    .select({
      id: watchHistory.id,
      mediaId: media.id,
      title: media.title,
      medium: media.medium,
      format: media.format,
      posterUrl: media.posterUrl,
      accent: media.accent,
      type: watchHistory.activityType,
      season: watchHistory.seasonNumber,
      episode: watchHistory.episodeNumber,
      units: watchHistory.units,
      date: watchHistory.activityDate,
    })
    .from(watchHistory)
    .innerJoin(media, eq(media.id, watchHistory.mediaId))
    .where(and(eq(watchHistory.userId, userId), mediaId ? eq(media.id, mediaId) : undefined))
    .orderBy(desc(watchHistory.activityDate), sql`${watchHistory.id}`)
    .limit(limit)
    .offset(offset);
}
