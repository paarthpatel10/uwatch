import type { Format, Medium, Status } from "@/domain/media";

/** One line of someone's list, whichever site it came from. */
export interface ImportEntry {
  /** Unique within a file; ties an entry to the details found for it. */
  key: string;
  malId: number | null;
  imdbId: string | null;
  medium: Medium;
  format: Format;
  title: string;
  year: number | null;
  genres: string[];
  runtimeMinutes: number | null;
  totalUnits: number | null;
  status: Status;
  units: number;
  /** False when the file only has ratings, so it can't overrule progress recorded here. */
  progressKnown: boolean;
  rating: number | null;
  rewatchCount: number;
  priority: number;
  notes: string | null;
  /** YYYY-MM-DD, or null when the list doesn't say. Never guessed. */
  startedOn: string | null;
  completedOn: string | null;
}

/** Partly filled dates ("2020-10-00") aren't real days, and rolling them over would invent one. */
export function realDay(value: string | undefined): string | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) && value >= "1900" ? value : null;
}
