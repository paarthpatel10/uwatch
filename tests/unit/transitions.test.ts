import { describe, expect, it } from "vitest";
import type { MediaShape } from "@/domain/progress";
import { changePosition, changeStatus, initialState, logRewatch } from "@/domain/transitions";

const now = new Date("2026-03-01T12:00:00Z");
const earlier = new Date("2025-01-01T12:00:00Z");
const show: MediaShape = {
  medium: "television",
  format: "series",
  totalUnits: null,
  releaseStatus: "finished",
  seasons: [
    { number: 1, episodeCount: 3 },
    { number: 2, episodeCount: 2 },
  ],
};
const film: MediaShape = { medium: "film", format: "movie", totalUnits: null, releaseStatus: null, seasons: [] };

describe("changing progress", () => {
  it("starts a planned title when the first episode is logged", () => {
    const { state, events } = changePosition(show, initialState(), { season: 1, episode: 2 }, now);
    expect(state).toMatchObject({ status: "watching", startedAt: now, lastWatchedAt: now });
    expect(events).toEqual([{ type: "progress", units: 2, season: 1, episode: 2 }]);
  });

  it("completes on the last episode, with one event rather than two", () => {
    const { state, events } = changePosition(show, initialState(), { season: 2, episode: 2 }, now);
    expect(state).toMatchObject({ status: "completed", completedAt: now });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ type: "completed", units: 5 });
  });

  it("stays in progress at the last episode of an ongoing show", () => {
    const { state } = changePosition({ ...show, releaseStatus: "ongoing" }, initialState(), { season: 2, episode: 2 }, now);
    expect(state.status).toBe("watching");
  });

  it("treats going backwards as a correction, not activity", () => {
    const done = changeStatus(show, initialState(), "completed", now).state;
    const { state, events, retractUnits } = changePosition(show, done, { season: 1, episode: 1 }, now);
    expect(events).toEqual([]);
    expect(retractUnits).toBe(4);
    expect(state).toMatchObject({ status: "watching", completedAt: null });
  });

  it("clamps an episode number the season doesn't have", () => {
    const { state } = changePosition(show, initialState(), { season: 1, episode: 99 }, now);
    expect(state.position).toEqual({ season: 1, episode: 3 });
  });
});

describe("changing status", () => {
  it("fills in progress on completion and counts only what was left", () => {
    const started = changePosition(show, initialState(), { season: 1, episode: 3 }, earlier).state;
    const { state, events } = changeStatus(show, started, "completed", now);
    expect(state.position).toEqual({ season: 2, episode: 2 });
    expect(state.startedAt).toBe(earlier);
    expect(events[0]?.units).toBe(2);
  });

  it("rewatching starts over and counts once finished", () => {
    const done = changeStatus(show, initialState(), "completed", earlier).state;
    const again = changeStatus(show, done, "rewatching", now).state;
    expect(again.position).toEqual({ season: 1, episode: 0 });
    const finished = changePosition(show, again, { season: 2, episode: 2 }, now);
    expect(finished.state).toMatchObject({ status: "completed", rewatchCount: 1, completedAt: earlier });
    expect(finished.events[0]?.type).toBe("rewatched");
  });

  it("does nothing when the status is unchanged", () => {
    expect(changeStatus(show, initialState(), "planned", now).events).toEqual([]);
  });

  it("logs a film rewatch without resetting it", () => {
    const seen = changeStatus(film, initialState(), "completed", earlier).state;
    const { state, events } = logRewatch(film, seen, now);
    expect(state).toMatchObject({ status: "completed", rewatchCount: 1, completedAt: earlier, lastWatchedAt: now });
    expect(events[0]).toMatchObject({ type: "rewatched", units: 1 });
  });
});
