import type { ActivityType, Status } from "./media";
import {
  advance,
  isFinishedAt,
  isSingle,
  positionFromUnits,
  totalUnits,
  unitsFromPosition,
  type MediaShape,
  type Position,
} from "./progress";

export interface TrackingState {
  status: Status;
  position: Position;
  startedAt: Date | null;
  completedAt: Date | null;
  lastWatchedAt: Date | null;
  rewatchCount: number;
}

export interface ActivityEvent {
  type: ActivityType;
  /** Episodes, chapters or films this event accounts for. Statistics sum these. */
  units: number;
  season: number | null;
  episode: number | null;
}

export interface Transition {
  state: TrackingState;
  events: ActivityEvent[];
  /** Units logged by mistake, to be taken back off the most recent activity. */
  retractUnits: number;
}

const START: Position = { season: null, episode: 0 };

export function initialState(): TrackingState {
  return {
    status: "planned",
    position: START,
    startedAt: null,
    completedAt: null,
    lastWatchedAt: null,
    rewatchCount: 0,
  };
}

function event(type: ActivityType, units = 0, position?: Position): ActivityEvent {
  return { type, units, season: position?.season ?? null, episode: position?.episode ?? null };
}

export function changeStatus(shape: MediaShape, state: TrackingState, to: Status, now: Date): Transition {
  if (to === state.status) return { state, events: [], retractUnits: 0 };
  const next: TrackingState = { ...state, status: to };

  switch (to) {
    case "planned":
      return { state: next, events: [], retractUnits: 0 };

    case "watching":
      next.startedAt ??= now;
      if (state.status === "completed") next.completedAt = null;
      return { state: next, events: [event("started")], retractUnits: 0 };

    case "on_hold":
      return { state: next, events: [event("paused")], retractUnits: 0 };

    case "dropped":
      return { state: next, events: [event("dropped")], retractUnits: 0 };

    case "rewatching":
      next.position = positionFromUnits(shape, 0);
      return { state: next, events: [event("rewatch_started")], retractUnits: 0 };

    case "completed": {
      const total = totalUnits(shape);
      const already = unitsFromPosition(shape, state.position);
      if (total !== null) next.position = positionFromUnits(shape, total);
      next.lastWatchedAt = now;
      next.completedAt ??= now;
      const units = total === null ? 0 : total - already;
      if (state.status === "rewatching") {
        next.rewatchCount += 1;
        return { state: next, events: [event("rewatched", units)], retractUnits: 0 };
      }
      return { state: next, events: [event("completed", units)], retractUnits: 0 };
    }
  }
}

export function changePosition(shape: MediaShape, state: TrackingState, to: Position, now: Date): Transition {
  // Normalise so "season 1, episode 99" can't be stored for a ten-episode season.
  const target = advance(shape, to, 0);
  const delta = unitsFromPosition(shape, target) - unitsFromPosition(shape, state.position);
  const next: TrackingState = { ...state, position: target };

  if (delta <= 0) {
    if (delta < 0 && state.status === "completed") {
      next.status = "watching";
      next.completedAt = null;
    }
    return { state: next, events: [], retractUnits: -delta };
  }

  next.lastWatchedAt = now;
  next.startedAt ??= now;
  if (state.status !== "rewatching") next.status = "watching";

  if (!isFinishedAt(shape, target)) {
    return { state: next, events: [event("progress", delta, target)], retractUnits: 0 };
  }

  next.status = "completed";
  next.completedAt ??= now;
  if (state.status === "rewatching") {
    next.rewatchCount += 1;
    return { state: next, events: [event("rewatched", delta)], retractUnits: 0 };
  }
  return { state: next, events: [event("completed", delta)], retractUnits: 0 };
}

/** "Watched it again" for films, where there is no progress to work through. */
export function logRewatch(shape: MediaShape, state: TrackingState, now: Date): Transition {
  if (!isSingle(shape)) return changeStatus(shape, state, "rewatching", now);
  if (state.status !== "completed") return changeStatus(shape, state, "completed", now);
  return {
    state: { ...state, rewatchCount: state.rewatchCount + 1, lastWatchedAt: now },
    events: [event("rewatched", 1)],
    retractUnits: 0,
  };
}
