import "server-only";
import { and, eq, or, type SQL } from "drizzle-orm";
import { getDb, type Database } from "@/db/client";
import { media, mediaSeasons, userLibrary } from "@/db/schema";
import type { Status } from "@/domain/media";
import type { Position } from "@/domain/progress";
import {
  changePosition,
  changeStatus,
  initialState,
  logRewatch,
  type TrackingState,
  type Transition,
} from "@/domain/transitions";
import { recordEvents, retractUnits } from "@/services/history";
import type { TitleDetails } from "@/services/metadata/types";
import { loadItems } from "./queries";
import { shapeOf, type LibraryItem } from "./types";

/** A problem the person can act on; its message is shown as written. */
export class LibraryError extends Error {}

const stateOf = (item: LibraryItem): TrackingState => ({
  status: item.status,
  position: item.position,
  startedAt: item.startedAt,
  completedAt: item.completedAt,
  lastWatchedAt: item.lastWatchedAt,
  rewatchCount: item.rewatchCount,
});

const columnsOf = (state: TrackingState) => ({
  status: state.status,
  currentSeason: state.position.season,
  currentEpisode: state.position.episode,
  startedAt: state.startedAt,
  completedAt: state.completedAt,
  lastWatchedAt: state.lastWatchedAt,
  rewatchCount: state.rewatchCount,
});

const owned = (userId: string, mediaId: string) =>
  and(eq(userLibrary.userId, userId), eq(userLibrary.mediaId, mediaId));

async function transition(
  userId: string,
  mediaId: string,
  apply: (item: LibraryItem, now: Date) => Transition,
  db?: Database,
) {
  const now = new Date();
  await (db ?? (await getDb())).transaction(async (tx) => {
    // Lock first: two quick taps must not both read the same starting point.
    await tx.select({ id: userLibrary.id }).from(userLibrary).where(owned(userId, mediaId)).for("update");
    const [item] = await loadItems(tx, userId, mediaId);
    if (!item) throw new LibraryError("That title isn't in your library.");
    const result = apply(item, now);
    await tx
      .update(userLibrary)
      .set({ ...columnsOf(result.state), updatedAt: now })
      .where(owned(userId, mediaId));
    await retractUnits(tx, userId, mediaId, result.retractUnits);
    await recordEvents(tx, userId, mediaId, result.events, now);
  });
}

export const setStatus = (userId: string, mediaId: string, status: Status, db?: Database) =>
  transition(userId, mediaId, (item, now) => changeStatus(shapeOf(item), stateOf(item), status, now), db);

export const setPosition = (userId: string, mediaId: string, position: Position, db?: Database) =>
  transition(userId, mediaId, (item, now) => changePosition(shapeOf(item), stateOf(item), position, now), db);

export const addRewatch = (userId: string, mediaId: string, db?: Database) =>
  transition(userId, mediaId, (item, now) => logRewatch(shapeOf(item), stateOf(item), now), db);

export async function setRating(userId: string, mediaId: string, rating: number | null, db?: Database) {
  const rows = await (db ?? (await getDb()))
    .update(userLibrary)
    .set({ rating, updatedAt: new Date() })
    .where(owned(userId, mediaId))
    .returning({ id: userLibrary.id });
  if (rows.length === 0) throw new LibraryError("That title isn't in your library.");
}

export async function removeTitle(userId: string, mediaId: string, db?: Database) {
  await (db ?? (await getDb())).delete(userLibrary).where(owned(userId, mediaId));
}

/** Finds the catalogue row for a title by any id we share with a provider, or creates it. */
export async function upsertMedia(db: Database, details: TitleDetails): Promise<string> {
  const { seasons, ...values } = details;
  const matches: SQL[] = [];
  if (details.tmdbId) matches.push(and(eq(media.tmdbId, details.tmdbId), eq(media.medium, details.medium))!);
  if (details.anilistId) matches.push(eq(media.anilistId, details.anilistId));
  if (details.tvmazeId) matches.push(eq(media.tvmazeId, details.tvmazeId));
  if (details.imdbId) matches.push(eq(media.imdbId, details.imdbId));

  const [existing] = matches.length ? await db.select().from(media).where(or(...matches)).limit(1) : [];
  if (existing) {
    // Remember every provider id, so the next search recognises the title directly.
    await db
      .update(media)
      .set({
        tmdbId: existing.tmdbId ?? details.tmdbId,
        anilistId: existing.anilistId ?? details.anilistId,
        tvmazeId: existing.tvmazeId ?? details.tvmazeId,
        imdbId: existing.imdbId ?? details.imdbId,
      })
      .where(eq(media.id, existing.id));
    return existing.id;
  }

  const [created] = await db.insert(media).values(values).returning({ id: media.id });
  if (seasons.length > 0) {
    await db.insert(mediaSeasons).values(seasons.map((season) => ({ ...season, mediaId: created!.id })));
  }
  return created!.id;
}

export async function addTitle(userId: string, details: TitleDetails, status: Status, database?: Database) {
  const db = database ?? (await getDb());
  const { mediaId, isNew } = await db.transaction(async (tx) => {
    const id = await upsertMedia(tx, details);
    const inserted = await tx
      .insert(userLibrary)
      .values({ userId, mediaId: id, ...columnsOf(initialState()) })
      .onConflictDoNothing()
      .returning({ id: userLibrary.id });
    if (inserted.length > 0) {
      const added = { type: "added" as const, units: 0, season: null, episode: null };
      await recordEvents(tx, userId, id, [added], new Date());
    }
    return { mediaId: id, isNew: inserted.length > 0 };
  });
  if (isNew && status !== "planned") await setStatus(userId, mediaId, status, db);
  return { mediaId, isNew };
}
