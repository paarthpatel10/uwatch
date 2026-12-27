import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { openEmbedded, type Database } from "@/db/client";
import { media, userLibrary, users, watchHistory } from "@/db/schema";
import {
  addManualTitle,
  addTitle,
  editEntry,
  editManualTitle,
  removeTitle,
  setPosition,
  setRating,
  setReview,
  setStatus,
} from "@/services/library/commands";
import { loadItems } from "@/services/library/queries";
import type { TitleDetails } from "@/services/metadata/types";
import { clearSamples, loadSamples } from "@/services/samples";

const ME = "00000000-0000-4000-8000-000000000001";
const YOU = "00000000-0000-4000-8000-000000000002";
const show: TitleDetails = {
  title: "Test Show", originalTitle: null, overview: null, posterUrl: null, backdropUrl: null, accent: null,
  releaseDate: "2020-01-01", releaseStatus: "finished", genres: ["Drama"], medium: "television", format: "series",
  runtimeMinutes: 50, totalUnits: null, tmdbId: null, anilistId: null, malId: null, tvmazeId: 1, imdbId: "tt1",
  seasons: [{ number: 1, name: null, episodeCount: 3 }, { number: 2, name: null, episodeCount: 2 }],
};

let db: Database;
beforeAll(async () => {
  db = await openEmbedded();
});
beforeEach(async () => {
  await db.delete(users);
  await db.delete(media);
  await db.insert(users).values([{ id: ME, email: "me@example.com" }, { id: YOU, email: "you@example.com" }]);
});
const mine = async (id: string) => (await loadItems(db, ME, id))[0]!;
const history = () => db.select().from(watchHistory).orderBy(watchHistory.activityDate);

describe("library against a real Postgres", () => {
  it("shares one catalogue row but keeps tracking separate per person", async () => {
    const a = await addTitle(ME, show, "watching", db);
    // The same show arriving from a different provider, matched by IMDb id.
    const b = await addTitle(YOU, { ...show, tvmazeId: null, tmdbId: 99 }, "planned", db);
    expect(b.mediaId).toBe(a.mediaId);
    expect((await db.select().from(media))[0]).toMatchObject({ tvmazeId: 1, tmdbId: 99 });
    await setRating(ME, a.mediaId, 8.5, db);
    expect((await mine(a.mediaId)).rating).toBe(8.5);
    expect((await loadItems(db, YOU, a.mediaId))[0]).toMatchObject({ rating: null, status: "planned" });
  });

  it("adding twice changes nothing", async () => {
    await addTitle(ME, show, "watching", db);
    expect(await addTitle(ME, show, "dropped", db)).toMatchObject({ isNew: false });
    expect(await db.select().from(userLibrary)).toHaveLength(1);
    expect((await db.select().from(userLibrary))[0]!.status).toBe("watching");
  });

  it("merges one sitting, completes on the finale, and takes back mistakes", async () => {
    const { mediaId } = await addTitle(ME, show, "watching", db);
    await setPosition(ME, mediaId, { season: 1, episode: 1 }, db);
    await setPosition(ME, mediaId, { season: 1, episode: 3 }, db);
    const progress = (await history()).filter((h) => h.activityType === "progress");
    expect(progress).toHaveLength(1);
    expect(progress[0]).toMatchObject({ units: 3, episodeNumber: 3 });

    await setPosition(ME, mediaId, { season: 2, episode: 2 }, db);
    expect(await mine(mediaId)).toMatchObject({ status: "completed", percent: 100 });
    await setPosition(ME, mediaId, { season: 1, episode: 1 }, db);
    expect(await mine(mediaId)).toMatchObject({ status: "watching", completedAt: null, units: 1 });
    expect((await history()).reduce((sum, h) => sum + h.units, 0)).toBe(1);
  });

  it("can't touch someone else's entry", async () => {
    const { mediaId } = await addTitle(ME, show, "watching", db);
    await expect(setStatus(YOU, mediaId, "dropped", db)).rejects.toThrow("isn't in your library");
    await expect(setRating(YOU, mediaId, 1, db)).rejects.toThrow("isn't in your library");
  });

  it("removing a title takes its history but not the catalogue row", async () => {
    const { mediaId } = await addTitle(ME, show, "completed", db);
    await removeTitle(ME, mediaId, db);
    expect(await history()).toEqual([]);
    expect(await db.select().from(media).where(eq(media.id, mediaId))).toHaveLength(1);
  });

  it("clears samples without touching real titles", async () => {
    await addTitle(ME, show, "watching", db);
    await loadSamples(ME, db);
    expect((await loadItems(db, ME)).length).toBeGreaterThan(15);
    await clearSamples(ME, db);
    expect((await loadItems(db, ME)).map((i) => i.title)).toEqual(["Test Show"]);
  });

  it("keeps, replaces and clears a review", async () => {
    const { mediaId } = await addTitle(ME, show, "completed", db);
    await setReview(ME, mediaId, "  Slow start.\n\nGreat ending.  ", db);
    expect(await mine(mediaId)).toMatchObject({ review: "Slow start.\n\nGreat ending." });
    expect((await mine(mediaId)).reviewedAt).toBeInstanceOf(Date);
    await setReview(ME, mediaId, "   ", db);
    expect(await mine(mediaId)).toMatchObject({ review: null, reviewedAt: null });
    await expect(setReview(YOU, mediaId, "hi", db)).rejects.toThrow("isn't in your library");
  });

  it("moves history with a corrected finish date", async () => {
    const { mediaId } = await addTitle(ME, show, "completed", db);
    await editEntry(ME, mediaId, { notes: "From Sam", startedOn: "2014-02-01", completedOn: "2014-03-09" }, db);
    expect(await mine(mediaId)).toMatchObject({ notes: "From Sam", completedAt: new Date("2014-03-09T12:00:00Z") });
    const done = (await history()).find((h) => h.activityType === "completed")!;
    expect(done.activityDate).toEqual(new Date("2014-03-09T12:00:00Z"));
    expect(done.units).toBe(5);
  });

  it("lets a film be backdated even when it carries a later start date", async () => {
    await loadSamples(ME, db);
    const film = (await loadItems(db, ME)).find((i) => i.title === "Interstellar")!;
    expect(film.startedAt).not.toBeNull();
    await editEntry(ME, film.mediaId, { notes: null, startedOn: "2026-03-24", completedOn: "2014-11-08" }, db);
    const day = new Date("2014-11-08T12:00:00Z");
    expect(await mine(film.mediaId)).toMatchObject({ startedAt: day, completedAt: day });
  });

  it("rejects impossible dates and changes nothing", async () => {
    const { mediaId } = await addTitle(ME, show, "completed", db);
    const before = await mine(mediaId);
    const edit = (startedOn: string, completedOn: string) => editEntry(ME, mediaId, { notes: "x", startedOn, completedOn }, db);
    await expect(edit("2015-01-02", "2015-01-01")).rejects.toThrow("before the start date");
    await expect(edit("2015-01-02", "2999-01-01")).rejects.toThrow("future");
    expect(await mine(mediaId)).toEqual(before);
  });

  it("hand-added titles: private, editable by their owner, gone when removed", async () => {
    const manual = { ...show, tvmazeId: null, imdbId: null };
    const { mediaId } = await addManualTitle(ME, manual, "watching", db);
    await expect(addManualTitle(ME, { ...manual, title: "test show" }, "planned", db)).rejects.toThrow("already in your library");
    expect((await addManualTitle(YOU, manual, "planned", db)).mediaId).not.toBe(mediaId);

    await setPosition(ME, mediaId, { season: 2, episode: 1 }, db);
    await expect(editManualTitle(YOU, mediaId, manual, db)).rejects.toThrow("Only titles you added");
    await editManualTitle(ME, mediaId, { ...manual, title: "Renamed", seasons: [{ number: 1, name: null, episodeCount: 2 }] }, db);
    expect(await mine(mediaId)).toMatchObject({ title: "Renamed", total: 2, isManual: true, position: { season: 1, episode: 2 } });

    await removeTitle(ME, mediaId, db);
    expect(await db.select().from(media).where(eq(media.id, mediaId))).toEqual([]);
  });

  it("a title from a provider can't be edited by hand", async () => {
    const { mediaId } = await addTitle(ME, show, "planned", db);
    await expect(editManualTitle(ME, mediaId, show, db)).rejects.toThrow("Only titles you added");
  });
});
