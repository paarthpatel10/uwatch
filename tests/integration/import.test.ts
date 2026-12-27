import { gzipSync } from "node:zlib";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { openEmbedded, type Database } from "@/db/client";
import { media, users, watchHistory } from "@/db/schema";
import { toTitleDetails, manualTitleSchema } from "@/domain/manual-title";
import { importEntries, type Lookup } from "@/services/import";
import { parseImdb } from "@/services/import/imdb";
import { parseMyAnimeList } from "@/services/import/myanimelist";
import { readList } from "@/services/import/read";
import { isSameTitle } from "@/services/metadata";
import { joinParts } from "@/services/metadata/anilist";
import { editEntry, setRating, setReview } from "@/services/library/commands";
import { loadItems } from "@/services/library/queries";
import { clearSamples, loadSamples } from "@/services/samples";

const ME = "00000000-0000-4000-8000-000000000001";
const entry = (id: number, title: string, extra: Record<string, string | number> = {}) => {
  const fields = {
    series_animedb_id: id, series_title: `<![CDATA[${title}]]>`, series_type: "TV", series_episodes: 12, my_watched_episodes: 12,
    my_start_date: "0000-00-00", my_finish_date: "0000-00-00", my_score: 0, my_status: "Completed", my_comments: "<![CDATA[]]>",
    my_times_watched: 0, my_priority: "LOW", my_rewatching: 0, my_rewatching_ep: 0, ...extra,
  };
  return `<anime>${Object.entries(fields).map(([k, v]) => `<${k}>${v}</${k}>`).join("\n")}</anime>`;
};
const file = (...entries: string[]) =>
  new TextEncoder().encode(`<?xml version="1.0"?><myanimelist><myinfo><user_total_anime>9</user_total_anime></myinfo>${entries.join("\n")}</myanimelist>`);

describe("reading a MyAnimeList export", () => {
  it("reads zipped and plain files the same way", () => {
    const plain = file(entry(1, "A"));
    expect(parseMyAnimeList(gzipSync(plain))).toEqual(parseMyAnimeList(plain));
  });

  it("keeps odd titles intact and treats blanks as unknown", () => {
    const [a] = parseMyAnimeList(file(entry(1, "Tom & <anime> Jerry </anime>", { my_start_date: "2020-10-00", my_finish_date: "2020-02-31" })));
    expect(a).toMatchObject({ title: "Tom & <anime> Jerry </anime>", rating: null, notes: null, startedOn: null, completedOn: null });
  });

  it("maps statuses, scores and rewatches", () => {
    const list = parseMyAnimeList(
      file(
        entry(1, "A", { my_status: "On-Hold", my_watched_episodes: 4, my_score: 8 }),
        entry(2, "B", { my_status: "Plan to Watch", my_watched_episodes: 0, my_priority: "HIGH" }),
        entry(3, "C", { my_rewatching: 1, my_rewatching_ep: 3, my_times_watched: 2 }),
      ),
    );
    expect(list).toMatchObject([
      { status: "on_hold", units: 4, rating: 8 },
      { status: "planned", priority: 2 },
      { status: "rewatching", units: 3, rewatchCount: 2 },
    ]);
  });

  it("explains files it can't use", () => {
    for (const bad of ["hello", "<html></html>", ""]) expect(() => parseMyAnimeList(new TextEncoder().encode(bad))).toThrow("couldn't be read");
    expect(() => parseMyAnimeList(new Uint8Array([0x1f, 0x8b, 1, 2]))).toThrow("couldn't be read");
    expect(() => parseMyAnimeList(file())).toThrow("no titles");
  });
});

const HEAD = "Const,Your Rating,Date Rated,Title,Original Title,URL,Title Type,IMDb Rating,Runtime (mins),Year,Genres,Num Votes,Release Date,Directors";
const imdb = (...rows: string[]) => [HEAD, ...rows].join("\n");
const FILM = 'tt0000001,8,2022-05-01,"The Good, the Bad ""and"" the Ugly",X,u,Movie,8.8,161,1966,"Western, Drama",1,1966-12-23,Leone';
const SHOW = "tt0000002,9,2022-05-01,Long Show,X,u,TV Series,9,45,2008,Crime,1,2008-01-20,";

describe("reading an IMDb export", () => {
  it("is recognised by its contents, not its name", () => {
    const read = (text: string) => readList(new TextEncoder().encode(text)).source;
    expect(read(imdb(FILM))).toBe("IMDb");
    expect(read("\uFEFF" + imdb(FILM).replaceAll("\n", "\r\n"))).toBe("IMDb");
  });

  it("dates films by rating day, but never a whole series", () => {
    expect(parseImdb(imdb(FILM, SHOW)).entries).toMatchObject([
      { title: 'The Good, the Bad "and" the Ugly', status: "completed", rating: 8, completedOn: "2022-05-01", genres: ["Western", "Drama"] },
      { title: "Long Show", medium: "television", status: "completed", rating: 9, completedOn: null },
    ]);
  });

  it("leaves catch-up days undated", () => {
    const films = (count: number, day: string) => Array.from({ length: count }, (_, n) => `tt9${day.slice(-2)}000${n},8,${day},Film ${n},X,u,Movie,7,90,2020,Drama,1,2020-01-01,`);
    const { entries } = parseImdb(imdb(...films(3, "2022-05-01"), ...films(4, "2022-05-02")));
    expect(entries.map((e) => e.completedOn)).toEqual([...Array(3).fill("2022-05-01"), ...Array(4).fill(null)]);
  });

  it("treats unrated titles as still to watch and reports what it can't track", () => {
    const { entries, skipped } = parseImdb(imdb("tt0000003,,,Someday,X,u,Movie,7,90,2020,Drama,1,2020-01-01,", "tt0000004,10,2022-01-01,Ozymandias,X,u,TV Episode,10,47,2013,Crime,1,2013-09-15,"));
    expect(entries).toMatchObject([{ title: "Someday", status: "planned", rating: null }]);
    expect(skipped).toEqual(["Ozymandias"]);
  });
});

const known = (title: string) => {
  const blank = { originalTitle: "", year: "2015", runtime: "", ongoing: false, genres: "", posterUrl: "", overview: "" };
  return toTitleDetails(manualTitleSchema.parse({ ...blank, medium: "anime", format: "series", title, units: "12" }));
};

describe("shows AniList splits into parts", () => {
  it("are joined back into the one MyAnimeList entry", () => {
    const part = (title: string, releaseDate: string, totalUnits: number | null) => ({ ...known(title), malId: 7, releaseDate, totalUnits });
    const parts = [part("Ball Run 2nd - 3rd STAGE", "2026-09-01", 11), part("Ball Run 1st STAGE", "2026-03-01", 1)];
    expect(joinParts([...parts, { ...known("Other"), malId: 8 }])).toMatchObject([{ title: "Other" }, { title: "Ball Run", totalUnits: 12, releaseDate: "2026-03-01" }]);
    expect(joinParts([parts[0]!, part("Ball Run 4th STAGE", "2027-01-01", null)])[0]!.totalUnits).toBeNull();
  });
});

describe("trusting TMDB's IMDb links", () => {
  const wanted = { imdbId: "tt1", title: "Garage Tapes", year: 2015, film: false, animated: false };
  const found = (title: string, releaseDate: string) => ({ ...known("Any"), title, releaseDate });
  it("rejects a link only when both the name and the year disagree", () => {
    expect(isSameTitle(wanted, found("Someone Else", "2018-01-01"))).toBe(false);
    expect(isSameTitle(wanted, found("Garage Tapes: Best Of", "2018-01-01"))).toBe(true);
    expect(isSameTitle(wanted, found("Another Name Abroad", "2016-01-01"))).toBe(true);
  });
});

describe("saving an imported list", () => {
  let db: Database;
  beforeAll(async () => {
    db = await openEmbedded();
  });
  beforeEach(async () => {
    await db.delete(users);
    await db.delete(media);
    await db.insert(users).values({ id: ME, email: "me@example.com" });
  });

  /** AniList knows every title except number 99. */
  const lookup: Lookup = async (entries) =>
    new Map(
      entries
        .filter((e) => e.malId !== 99)
        .map((e) => {
          return [e.key, { ...known(e.title), malId: e.malId, anilistId: e.malId === 5 ? 1 : e.malId! + 1000 }];
        }),
    );
  const load = (entries: string[], updateExisting = false) =>
    importEntries(ME, parseMyAnimeList(file(...entries)), { updateExisting, lookup }, db);
  const find = async (title: string) => (await loadItems(db, ME)).find((i) => i.title === title)!;
  const history = () => db.select().from(watchHistory);

  it("only dates what the file dates", async () => {
    await load([entry(1, "Dated", { my_finish_date: "2020-11-21", my_score: 9 }), entry(2, "Undated")]);
    expect(await find("Dated")).toMatchObject({ status: "completed", rating: 9, percent: 100, completedAt: new Date("2020-11-21T12:00:00Z") });
    expect(await find("Undated")).toMatchObject({ status: "completed", percent: 100, completedAt: null });
    expect(await history()).toMatchObject([{ activityType: "completed", units: 12, activityDate: new Date("2020-11-21T12:00:00Z") }]);
  });

  it("an undated title joins the history once it's given a date", async () => {
    await load([entry(2, "Undated")]);
    const { mediaId } = await find("Undated");
    await editEntry(ME, mediaId, { notes: "just a note", startedOn: null, completedOn: null }, db);
    expect(await history()).toEqual([]);
    await editEntry(ME, mediaId, { notes: null, startedOn: null, completedOn: "2019-05-05" }, db);
    expect(await history()).toMatchObject([{ units: 12, activityDate: new Date("2019-05-05T12:00:00Z") }]);
  });

  it("importing twice changes nothing unless asked, and never touches reviews", async () => {
    const first = [entry(1, "A", { my_status: "Watching", my_watched_episodes: 3, my_score: 7 }), entry(99, "Obscure")];
    expect(await load(first)).toEqual({ added: 2, updated: 0, kept: 0, unmatched: ["Obscure"] });
    const { mediaId } = await find("A");
    await setReview(ME, mediaId, "Mine", db);
    await setRating(ME, mediaId, 8.5, db);

    const later = [entry(1, "A", { my_finish_date: "2024-01-02" }), entry(99, "Obscure")];
    expect(await load(later)).toMatchObject({ added: 0, updated: 0, kept: 2 });
    expect(await find("A")).toMatchObject({ status: "watching", rating: 8.5 });

    expect(await load(later, true)).toMatchObject({ added: 0, updated: 2 });
    await load(later, true);
    // The file has no score, so the one given here stays.
    expect(await find("A")).toMatchObject({ status: "completed", rating: 8.5, review: "Mine" });
    expect(await history()).toHaveLength(1);
    expect(await loadItems(db, ME)).toHaveLength(2);
  });

  it("replaces a sample with the real entry, so clearing samples can't delete it", async () => {
    await loadSamples(ME, db);
    // AniList id 1 is Cowboy Bebop, which is also a sample with invented history.
    await load([entry(5, "Cowboy Bebop", { my_score: 10 })]);
    await clearSamples(ME, db);
    const items = await loadItems(db, ME);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ rating: 10, completedAt: null, isSample: false });
    expect(await history()).toEqual([]);
  });

  it("a rating-only file never overrules progress, but does finish something planned", async () => {
    await load([entry(1, "Long Show", { my_status: "Watching", my_watched_episodes: 5, my_score: 6 }), entry(2, "Planned", { my_status: "Plan to Watch", my_watched_episodes: 0 })]);
    const [one] = parseImdb(imdb(SHOW)).entries;
    const known = await lookup(parseMyAnimeList(file(entry(1, "Long Show"), entry(2, "Planned"))));
    const same = new Map([["a", known.get("mal:anime:1")!], ["b", known.get("mal:anime:2")!]]);
    const list = [{ ...one!, key: "a" }, { ...one!, key: "b" }];
    const run = (updateExisting: boolean) => importEntries(ME, list, { updateExisting, lookup: async () => same }, db);
    expect(await run(false)).toMatchObject({ kept: 2 });
    await run(true);
    expect(await find("Long Show")).toMatchObject({ status: "watching", units: 5, rating: 9 });
    expect(await find("Planned")).toMatchObject({ status: "completed", percent: 100, rating: 9 });
  });

  it("never shortens progress to fit a smaller episode count", async () => {
    await load([entry(1, "Long One", { my_status: "Watching", my_watched_episodes: 15, series_episodes: 0 })]);
    expect(await find("Long One")).toMatchObject({ units: 15, total: null });
  });

  it("saves nothing when the lookup fails", async () => {
    const failing = importEntries(ME, parseMyAnimeList(file(entry(1, "A"))), { updateExisting: false, lookup: () => Promise.reject(new Error("down")) }, db);
    await expect(failing).rejects.toThrow("down");
    expect(await loadItems(db, ME)).toEqual([]);
  });
});
