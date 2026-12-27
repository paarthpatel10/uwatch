import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { env } from "@/config/env";
import { getDb } from "@/db/client";
import { media, watchHistory } from "@/db/schema";
import { MEDIUMS, type Medium } from "@/domain/media";
import type { LibraryItem } from "./library/types";

export type ByMedium = Record<Medium, number>;
const zero = (): ByMedium => ({ film: 0, television: 0, anime: 0, manga: 0 });

export function mean(values: number[]): number | null {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

const isRated = (item: LibraryItem): item is LibraryItem & { rating: number } => item.rating !== null;
/** Rewatching something means it has been finished before. */
export const isFinished = (item: LibraryItem) => item.status === "completed" || item.status === "rewatching";

export function summarize(items: LibraryItem[]) {
  const tracked = zero();
  const finished = zero();
  for (const item of items) {
    tracked[item.medium] += 1;
    if (isFinished(item)) finished[item.medium] += 1;
  }
  const averages = Object.fromEntries(
    MEDIUMS.map((m) => [m, mean(items.filter((i) => i.medium === m).filter(isRated).map((i) => i.rating))]),
  ) as Record<Medium, number | null>;
  const rated = items.filter(isRated);
  return { tracked, finished, averages, average: mean(rated.map((i) => i.rating)), ratedCount: rated.length };
}

/** Ratings grouped by whole number; 8.5 counts toward 8. */
export function ratingSpread(items: LibraryItem[]) {
  const counts = Array.from({ length: 10 }, (_, i) => ({ score: i + 1, count: 0 }));
  for (const item of items.filter(isRated)) counts[Math.max(0, Math.floor(item.rating) - 1)]!.count += 1;
  return counts;
}

export function genreCounts(items: LibraryItem[], limit = 8) {
  const counts = new Map<string, number>();
  for (const item of items) for (const genre of item.genres) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  return [...counts]
    .map(([genre, count]) => ({ genre, count }))
    .sort((a, b) => b.count - a.count || a.genre.localeCompare(b.genre))
    .slice(0, limit);
}

export interface Period {
  key: string;
  units: ByMedium;
}

/** Everything watched, by month in the person's own time zone. */
export async function monthlyActivity(userId: string): Promise<Period[]> {
  const db = await getDb();
  const month = sql<string>`to_char(${watchHistory.activityDate} at time zone ${sql.raw(`'${env.timeZone.replace(/[^\w/+-]/g, "")}'`)}, 'YYYY-MM')`;
  const rows = await db
    .select({ month, medium: media.medium, units: sql<number>`sum(${watchHistory.units})::int` })
    .from(watchHistory)
    .innerJoin(media, eq(media.id, watchHistory.mediaId))
    .where(and(eq(watchHistory.userId, userId), gt(watchHistory.units, 0)))
    .groupBy(month, media.medium);
  const periods = new Map<string, Period>();
  for (const row of rows) {
    const period = periods.get(row.month) ?? { key: row.month, units: zero() };
    period.units[row.medium] = row.units;
    periods.set(row.month, period);
  }
  return [...periods.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function yearlyTotals(months: Period[]): Period[] {
  const years = new Map<string, Period>();
  for (const { key, units } of months) {
    const year = key.slice(0, 4);
    const total = years.get(year) ?? { key: year, units: zero() };
    for (const m of MEDIUMS) total.units[m] += units[m];
    years.set(year, total);
  }
  return [...years.values()];
}
