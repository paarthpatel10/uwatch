export const MEDIUMS = ["film", "television", "anime", "manga"] as const;
export type Medium = (typeof MEDIUMS)[number];

export const FORMATS = ["movie", "series", "special"] as const;
export type Format = (typeof FORMATS)[number];

export const STATUSES = ["planned", "watching", "completed", "on_hold", "dropped", "rewatching"] as const;
export type Status = (typeof STATUSES)[number];

export const RELEASE_STATUSES = ["upcoming", "ongoing", "finished"] as const;
export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];

export const ACTIVITY_TYPES = [
  "added",
  "started",
  "progress",
  "completed",
  "rewatch_started",
  "rewatched",
  "paused",
  "dropped",
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Formats that make sense for each medium; used by the manual form and its validation. */
export const FORMATS_BY_MEDIUM: Record<Medium, readonly Format[]> = {
  film: ["movie"],
  television: ["series", "special"],
  anime: ["series", "movie", "special"],
  manga: ["series", "special"],
};

export const MEDIUM_LABELS: Record<Medium, { one: string; many: string }> = {
  film: { one: "Movie", many: "Movies" },
  television: { one: "TV show", many: "TV shows" },
  anime: { one: "Anime", many: "Anime" },
  manga: { one: "Manga", many: "Manga" },
};

/** "Anime film" and "Movie" are different things, and the label says which. */
export function kindLabel(medium: Medium, format: Format): string {
  if (medium === "anime" && format === "movie") return "Anime film";
  if (medium === "anime" && format === "special") return "Anime special";
  if (medium === "television" && format === "special") return "TV special";
  if (medium === "manga" && format === "special") return "One-shot";
  return MEDIUM_LABELS[medium].one;
}

/** Manga is read, everything else is watched. */
export function statusLabel(status: Status, medium?: Medium): string {
  const reads = medium === "manga";
  switch (status) {
    case "planned":
      return reads ? "Plan to read" : "Plan to watch";
    case "watching":
      return reads ? "Reading" : "Watching";
    case "completed":
      return "Completed";
    case "on_hold":
      return "On hold";
    case "dropped":
      return "Dropped";
    case "rewatching":
      return reads ? "Rereading" : "Rewatching";
  }
}

/** What finishing something in one sitting is called: a film is watched, a one-shot is read. */
export const singleDoneLabel = (medium: Medium) => (medium === "manga" ? "Read" : "Watched");

export function unitLabel(medium: Medium, count = 1): string {
  const word = medium === "manga" ? "chapter" : "episode";
  return count === 1 ? word : `${word}s`;
}

export const REVIEW_LIMIT = 20_000;

export const PRIORITIES = [
  { value: 0, label: "Someday" },
  { value: 1, label: "Soon" },
  { value: 2, label: "Up next" },
] as const;
