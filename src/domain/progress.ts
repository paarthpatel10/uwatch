import type { Format, Medium, ReleaseStatus } from "./media";

/**
 * Progress is stored as a position (season + episode) because that survives a
 * provider adding a season. All arithmetic happens in "units": episodes or
 * chapters counted from the very beginning.
 */
export interface Season {
  number: number;
  episodeCount: number | null;
}

export interface MediaShape {
  medium: Medium;
  format: Format;
  totalUnits: number | null;
  releaseStatus: ReleaseStatus | null;
  seasons: Season[];
}

export interface Position {
  season: number | null;
  episode: number;
}

/** Things you finish in one sitting: a film, a one-shot, a single special. */
export function isSingle(shape: MediaShape): boolean {
  if (shape.format === "movie") return true;
  return shape.format === "special" && (shape.totalUnits ?? 1) <= 1;
}

/** Seasons we can do arithmetic across: ordered, and every length known. */
export function countedSeasons(shape: MediaShape): { number: number; episodeCount: number }[] {
  const ordered = [...shape.seasons].sort((a, b) => a.number - b.number);
  const counted = ordered.filter((s): s is { number: number; episodeCount: number } => (s.episodeCount ?? 0) > 0);
  return counted.length === ordered.length ? counted : [];
}

export function totalUnits(shape: MediaShape): number | null {
  if (isSingle(shape)) return 1;
  const seasons = countedSeasons(shape);
  if (seasons.length > 0) return seasons.reduce((sum, s) => sum + s.episodeCount, 0);
  return shape.totalUnits && shape.totalUnits > 0 ? shape.totalUnits : null;
}

export function unitsFromPosition(shape: MediaShape, position: Position): number {
  const total = totalUnits(shape);
  const seasons = countedSeasons(shape);
  let units = Math.max(0, position.episode);
  if (seasons.length > 0 && position.season !== null) {
    units = 0;
    for (const season of seasons) {
      if (season.number < position.season) units += season.episodeCount;
      if (season.number === position.season) units += Math.min(Math.max(0, position.episode), season.episodeCount);
    }
  }
  return total === null ? units : Math.min(units, total);
}

export function positionFromUnits(shape: MediaShape, units: number): Position {
  const total = totalUnits(shape);
  const clamped = Math.max(0, total === null ? units : Math.min(units, total));
  const seasons = countedSeasons(shape);
  const first = seasons[0];
  if (!first) return { season: null, episode: clamped };

  let remaining = clamped;
  for (const season of seasons) {
    if (remaining <= season.episodeCount) return { season: season.number, episode: remaining };
    remaining -= season.episodeCount;
  }
  const last = seasons[seasons.length - 1]!;
  return { season: last.number, episode: last.episodeCount };
}

/** Moves by whole units, rolling over season boundaries in both directions. */
export function advance(shape: MediaShape, position: Position, by: number): Position {
  const next = positionFromUnits(shape, unitsFromPosition(shape, position) + by);
  // Without season lengths we can't roll over, so keep the season the person set.
  return countedSeasons(shape).length > 0 ? next : { ...next, season: position.season };
}

export function percentComplete(shape: MediaShape, position: Position): number | null {
  const total = totalUnits(shape);
  if (!total) return null;
  return Math.round((unitsFromPosition(shape, position) / total) * 100);
}

/** An ongoing title can be caught up without being finished. */
export function isFinishedAt(shape: MediaShape, position: Position): boolean {
  const total = totalUnits(shape);
  if (total === null || shape.releaseStatus === "ongoing") return false;
  return unitsFromPosition(shape, position) >= total;
}
