import { describe, expect, it } from "vitest";
import {
  advance,
  isFinishedAt,
  isSingle,
  percentComplete,
  positionFromUnits,
  totalUnits,
  unitsFromPosition,
  type MediaShape,
} from "@/domain/progress";

const show: MediaShape = {
  medium: "television",
  format: "series",
  totalUnits: null,
  releaseStatus: "finished",
  seasons: [
    { number: 2, episodeCount: 5 },
    { number: 1, episodeCount: 10 },
  ],
};
const anime: MediaShape = { medium: "anime", format: "series", totalUnits: 28, releaseStatus: "finished", seasons: [] };
const openEnded: MediaShape = { ...anime, totalUnits: null, releaseStatus: "ongoing" };
const film: MediaShape = { medium: "film", format: "movie", totalUnits: null, releaseStatus: null, seasons: [] };

describe("progress across seasons", () => {
  it("adds up seasons regardless of the order they arrive in", () => {
    expect(totalUnits(show)).toBe(15);
    expect(unitsFromPosition(show, { season: 2, episode: 3 })).toBe(13);
  });

  it("round-trips every unit through a position", () => {
    for (let units = 0; units <= 15; units++) {
      expect(unitsFromPosition(show, positionFromUnits(show, units))).toBe(units);
    }
  });

  it("rolls into the next season, and back", () => {
    expect(advance(show, { season: 1, episode: 10 }, 1)).toEqual({ season: 2, episode: 1 });
    expect(advance(show, { season: 2, episode: 1 }, -1)).toEqual({ season: 1, episode: 10 });
  });

  it("never goes past the end or before the start", () => {
    expect(advance(show, { season: 2, episode: 5 }, 1)).toEqual({ season: 2, episode: 5 });
    expect(advance(show, { season: 1, episode: 0 }, -1)).toEqual({ season: 1, episode: 0 });
  });

  it("does not guess when a season's length is unknown", () => {
    const partial = { ...show, seasons: [...show.seasons, { number: 3, episodeCount: null }] };
    expect(totalUnits(partial)).toBeNull();
    expect(advance(partial, { season: 3, episode: 4 }, 1)).toEqual({ season: 3, episode: 5 });
  });
});

describe("titles without seasons", () => {
  it("measures percentage only when the total is known", () => {
    expect(percentComplete(anime, { season: null, episode: 7 })).toBe(25);
    expect(percentComplete(openEnded, { season: null, episode: 700 })).toBeNull();
  });

  it("treats films and single specials as one sitting", () => {
    expect(isSingle(film)).toBe(true);
    expect(isSingle({ ...anime, format: "special", totalUnits: 1 })).toBe(true);
    expect(isSingle({ ...anime, format: "special", totalUnits: 6 })).toBe(false);
    expect(totalUnits(film)).toBe(1);
  });

  it("separates caught up from finished", () => {
    const last = { season: null, episode: 28 };
    expect(isFinishedAt(anime, last)).toBe(true);
    expect(isFinishedAt({ ...anime, releaseStatus: "ongoing" }, last)).toBe(false);
  });
});
