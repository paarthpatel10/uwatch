import "server-only";
import { and, eq, or, sql, type SQL } from "drizzle-orm";
import { getDb, type Database } from "@/db/client";
import { media, mediaSeasons, userLibrary, type LibraryRow } from "@/db/schema";
import type { Status } from "@/domain/media";
import { advance, isSingle, positionFromUnits, totalUnits, type Position } from "@/domain/progress";
import {
  changePosition,
  changeStatus,
  initialState,
  logRewatch,
  type TrackingState,
  type Transition,
} from "@/domain/transitions";
import { dayKey } from "@/lib/dates";
import { moveCompletion, recordEvents, retractUnits } from "@/services/history";
import type { TitleDetails } from "@/services/metadata/types";
import { loadItems } from "./queries";
import { hasFinished, shapeOf, type LibraryItem } from "./types";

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

type EntryPatch = Partial<Pick<LibraryRow, "rating" | "priority" | "review" | "reviewedAt">>;

async function patchEntry(userId: string, mediaId: string, patch: EntryPatch, db?: Database) {
  const rows = await (db ?? (await getDb()))
    .update(userLibrary)
    .set({ ...patch, updatedAt: new Date() })
    .where(owned(userId, mediaId))
    .returning({ id: userLibrary.id });
  if (rows.length === 0) throw new LibraryError("That title isn't in your library.");
}

export const setRating = (userId: string, mediaId: string, rating: number | null, db?: Database) =>
  patchEntry(userId, mediaId, { rating }, db);

export const setPriority = (userId: string, mediaId: string, priority: number, db?: Database) =>
  patchEntry(userId, mediaId, { priority }, db);

export const setReview = (userId: string, mediaId: string, text: string, db?: Database) => {
  const review = text.trim() || null;
  return patchEntry(userId, mediaId, { review, reviewedAt: review ? new Date() : null }, db);
};

/** Dates are plain days (YYYY-MM-DD); noon UTC is the same day almost everywhere. */
export const fromDay = (day: string) => new Date(`${day}T12:00:00Z`);

export interface EntryEdit {
  notes: string | null;
  startedOn: string | null;
  completedOn: string | null;
}

export async function editEntry(userId: string, mediaId: string, edit: EntryEdit, database?: Database) {
  await (database ?? (await getDb())).transaction(async (tx) => {
    const [item] = await loadItems(tx, userId, mediaId);
    if (!item) throw new LibraryError("That title isn't in your library.");
    const today = dayKey(new Date());
    const { completedOn } = edit;
    // A film starts and ends in one sitting, so its start date just follows the day it was watched.
    const startedOn = isSingle(shapeOf(item)) ? completedOn : edit.startedOn;
    if ([startedOn, completedOn].some((day) => day && day > today)) throw new LibraryError("Dates can't be in the future.");
    if (startedOn && completedOn && startedOn > completedOn) {
      throw new LibraryError("The finish date is before the start date.");
    }

    // Keep the exact time when the day itself hasn't changed.
    const resolve = (day: string | null, current: Date | null) =>
      day === null ? null : current && dayKey(current) === day ? current : fromDay(day);
    const startedAt = resolve(startedOn, item.startedAt);
    const patch: Partial<LibraryRow> = { notes: edit.notes, startedAt, updatedAt: new Date() };

    if (hasFinished(item) && completedOn) {
      const completedAt = resolve(completedOn, item.completedAt)!;
      if (completedAt.getTime() !== item.completedAt?.getTime()) {
        patch.completedAt = completedAt;
        if (item.rewatchCount === 0 && item.status === "completed") patch.lastWatchedAt = completedAt;
        await moveCompletion(tx, userId, mediaId, completedAt, item.units);
      }
    }
    await tx.update(userLibrary).set(patch).where(owned(userId, mediaId));
  });
}

export async function removeTitle(userId: string, mediaId: string, database?: Database) {
  await (database ?? (await getDb())).transaction(async (tx) => {
    await tx.delete(userLibrary).where(owned(userId, mediaId));
    // A hand-added title belongs to one person, so nothing else can need it.
    await tx.delete(media).where(and(eq(media.id, mediaId), eq(media.createdBy, userId)));
  });
}

/** Finds the catalogue row for a title by any id we share with a provider, or creates it. */
export async function upsertMedia(db: Database, details: TitleDetails): Promise<string> {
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
        malId: existing.malId ?? details.malId,
        tvmazeId: existing.tvmazeId ?? details.tvmazeId,
        imdbId: existing.imdbId ?? details.imdbId,
      })
      .where(eq(media.id, existing.id));
    return existing.id;
  }

  return insertMedia(db, details, null);
}

export async function insertMedia(db: Database, details: TitleDetails, createdBy: string | null): Promise<string> {
  const { seasons, ...values } = details;
  const [created] = await db.insert(media).values({ ...values, createdBy }).returning({ id: media.id });
  await replaceSeasons(db, created!.id, seasons);
  return created!.id;
}

async function replaceSeasons(db: Database, mediaId: string, seasons: TitleDetails["seasons"]) {
  await db.delete(mediaSeasons).where(eq(mediaSeasons.mediaId, mediaId));
  if (seasons.length > 0) await db.insert(mediaSeasons).values(seasons.map((season) => ({ ...season, mediaId })));
}

export const addTitle = (userId: string, details: TitleDetails, status: Status, database?: Database) =>
  addToLibrary(userId, status, (tx) => upsertMedia(tx, details), database);

/** Hand-added titles stay out of the shared catalogue: only their creator sees them. */
export const addManualTitle = (userId: string, details: TitleDetails, status: Status, database?: Database) =>
  addToLibrary(
    userId,
    status,
    async (tx) => {
      const year = details.releaseDate?.slice(0, 4) ?? null;
      const [twin] = await tx
        .select({ id: media.id })
        .from(userLibrary)
        .innerJoin(media, eq(media.id, userLibrary.mediaId))
        .where(
          and(
            eq(userLibrary.userId, userId),
            eq(media.medium, details.medium),
            sql`lower(${media.title}) = lower(${details.title})`,
            sql`to_char(${media.releaseDate}, 'YYYY') is not distinct from ${year}::text`,
          ),
        )
        .limit(1);
      if (twin) throw new LibraryError(`${details.title} is already in your library.`);
      return insertMedia(tx, details, userId);
    },
    database,
  );

export async function editManualTitle(userId: string, mediaId: string, details: TitleDetails, database?: Database) {
  await (database ?? (await getDb())).transaction(async (tx) => {
    const { seasons, ...values } = details;
    const updated = await tx
      .update(media)
      .set({ ...values, updatedAt: new Date() })
      .where(and(eq(media.id, mediaId), eq(media.createdBy, userId)))
      .returning({ id: media.id });
    if (updated.length === 0) throw new LibraryError("Only titles you added by hand can be edited.");
    await replaceSeasons(tx, mediaId, seasons);

    // The new episode counts may no longer fit the saved place.
    const [item] = await loadItems(tx, userId, mediaId);
    if (!item) return;
    const total = totalUnits(details);
    const position =
      item.status === "completed" && total !== null
        ? positionFromUnits(details, total)
        : advance(details, { season: item.position.season ?? seasons[0]?.number ?? null, episode: item.position.episode }, 0);
    await tx
      .update(userLibrary)
      .set({ currentSeason: seasons.length > 0 ? position.season : null, currentEpisode: position.episode })
      .where(owned(userId, mediaId));
  });
}

async function addToLibrary(
  userId: string,
  status: Status,
  findOrCreate: (db: Database) => Promise<string>,
  database?: Database,
) {
  const db = database ?? (await getDb());
  const { mediaId, isNew } = await db.transaction(async (tx) => {
    const id = await findOrCreate(tx);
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
