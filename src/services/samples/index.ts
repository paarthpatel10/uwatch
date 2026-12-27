import "server-only";
import { and, eq } from "drizzle-orm";
import { getDb, type Database } from "@/db/client";
import { userLibrary, watchHistory } from "@/db/schema";
import type { ActivityType, Status } from "@/domain/media";
import { positionFromUnits, totalUnits, type MediaShape } from "@/domain/progress";
import { upsertMedia } from "@/services/library/commands";
import type { TitleDetails } from "@/services/metadata/types";
import titles from "./titles.json";

/**
 * Development fixtures: real titles with invented viewing activity. Rows are
 * flagged `is_sample`, the UI says so, and one button removes them all.
 */
interface Plan {
  title: string;
  status: Status;
  rating?: number;
  /** Units watched so far; ignored when completed. */
  units?: number;
  addedDaysAgo: number;
  finishedDaysAgo?: number;
  /** Days ago on which progress was logged, oldest first. */
  sittings?: number[];
  rewatches?: number;
  priority?: number;
}

const PLANS: Plan[] = [
  { title: "Frieren: Beyond Journey’s End", status: "watching", rating: 9.5, units: 17, addedDaysAgo: 24, sittings: [20, 13, 6, 0] },
  { title: "Severance", status: "watching", rating: 9, units: 13, addedDaysAgo: 40, sittings: [36, 29, 12, 1] },
  { title: "Chainsaw Man", status: "watching", rating: 8.5, units: 97, addedDaysAgo: 62, sittings: [58, 44, 21, 2] },
  { title: "Vinland Saga", status: "watching", units: 9, addedDaysAgo: 18, sittings: [15, 4] },
  { title: "Dark", status: "on_hold", rating: 8.5, units: 14, addedDaysAgo: 130, sittings: [126, 118, 97] },
  { title: "Breaking Bad", status: "completed", rating: 10, addedDaysAgo: 330, finishedDaysAgo: 214, sittings: [318, 290, 262, 240, 214] },
  { title: "Cowboy Bebop", status: "completed", rating: 9.5, addedDaysAgo: 200, finishedDaysAgo: 160, sittings: [190, 176, 160] },
  { title: "Interstellar", status: "completed", rating: 9.5, addedDaysAgo: 280, finishedDaysAgo: 278, rewatches: 1 },
  { title: "The Dark Knight", status: "completed", rating: 9, addedDaysAgo: 236, finishedDaysAgo: 236 },
  { title: "Parasite", status: "completed", rating: 9, addedDaysAgo: 150, finishedDaysAgo: 147 },
  { title: "Whiplash", status: "completed", rating: 8.5, addedDaysAgo: 88, finishedDaysAgo: 85 },
  { title: "Spirited Away", status: "completed", rating: 10, addedDaysAgo: 54, finishedDaysAgo: 50 },
  { title: "Your Name.", status: "completed", rating: 8, addedDaysAgo: 10, finishedDaysAgo: 8 },
  { title: "Blade Runner 2049", status: "planned", addedDaysAgo: 5, priority: 2 },
  { title: "The Bear", status: "planned", addedDaysAgo: 9, priority: 2 },
  { title: "Berserk", status: "planned", addedDaysAgo: 3, priority: 1 },
  { title: "Dune", status: "planned", addedDaysAgo: 7, priority: 1 },
  { title: "Vagabond", status: "planned", addedDaysAgo: 31 },
];

const DAY = 24 * 60 * 60 * 1000;

function historyFor(plan: Plan, shape: MediaShape, daysAgo: (days: number, minutes?: number) => Date) {
  const total = totalUnits(shape);
  const target = plan.status === "completed" ? (total ?? 0) : (plan.units ?? 0);
  const rows: { type: ActivityType; units: number; date: Date; season?: number | null; episode?: number | null }[] = [
    { type: "added", units: 0, date: daysAgo(plan.addedDaysAgo, 60) },
  ];
  const sittings = plan.sittings ?? (plan.finishedDaysAgo === undefined ? [] : [plan.finishedDaysAgo]);
  let seen = 0;
  sittings.forEach((days, index) => {
    const next = Math.round((target * (index + 1)) / sittings.length);
    const finishing = plan.status === "completed" && index === sittings.length - 1;
    const { season, episode } = positionFromUnits(shape, next);
    const date = daysAgo(days);
    rows.push({ type: finishing ? "completed" : "progress", units: next - seen, date, season, episode });
    seen = next;
  });
  if (plan.rewatches) rows.push({ type: "rewatched", units: 1, date: daysAgo(33) });
  if (plan.status === "on_hold") rows.push({ type: "paused", units: 0, date: daysAgo(90) });
  return { rows, target };
}

export async function loadSamples(userId: string, database?: Database) {
  const now = Date.now();
  const daysAgo = (days: number, minutesEarlier = 0) => new Date(now - days * DAY - minutesEarlier * 60_000);
  await (database ?? (await getDb())).transaction(async (tx) => {
    for (const plan of PLANS) {
      const details = (titles as unknown as TitleDetails[]).find((t) => t.title === plan.title);
      if (!details) throw new Error(`No fixture named ${plan.title}`);
      const mediaId = await upsertMedia(tx, details);
      const { rows, target } = historyFor(plan, details, daysAgo);
      const position = positionFromUnits(details, target);
      const active = rows.filter((row) => row.units > 0);

      const inserted = await tx
        .insert(userLibrary)
        .values({
          userId,
          mediaId,
          status: plan.status,
          rating: plan.rating ?? null,
          currentSeason: position.season,
          currentEpisode: position.episode,
          rewatchCount: plan.rewatches ?? 0,
          priority: plan.priority ?? 0,
          startedAt: active[0]?.date ?? null,
          completedAt: plan.finishedDaysAgo === undefined ? null : daysAgo(plan.finishedDaysAgo),
          lastWatchedAt: active.at(-1)?.date ?? null,
          createdAt: daysAgo(plan.addedDaysAgo, 60),
          isSample: true,
        })
        // Never touch a title the person already added themselves.
        .onConflictDoNothing()
        .returning({ id: userLibrary.id });
      if (inserted.length === 0) continue;

      await tx.insert(watchHistory).values(
        rows.map((row) => ({
          userId,
          mediaId,
          activityType: row.type,
          units: row.units,
          seasonNumber: row.season ?? null,
          episodeNumber: row.episode ?? null,
          activityDate: row.date,
        })),
      );
    }
  });
}

export async function clearSamples(userId: string, database?: Database) {
  await (database ?? (await getDb()))
    .delete(userLibrary)
    .where(and(eq(userLibrary.userId, userId), eq(userLibrary.isSample, true)));
}
