import { FORMATS, MEDIUMS, STATUSES, type Format, type Medium, type Status } from "@/domain/media";
import type { LibraryItem } from "@/services/library/types";

export const SORTS = {
  added: "Recently added",
  title: "Title",
  release: "Release date",
  rating: "Your rating",
  priority: "Priority",
} as const;
export type Sort = keyof typeof SORTS;

export interface Filters {
  q: string;
  medium: Medium | null;
  format: Format | null;
  status: Status | null;
  genre: string | null;
  minRating: number | null;
  sort: Sort;
  view: "grid" | "list";
}

type Params = Record<string, string | string[] | undefined>;

const oneOf = <T extends string>(options: readonly T[], value: string | undefined) =>
  options.find((option) => option === value) ?? null;

/** The address bar is the source of truth, so any view can be bookmarked. Bad values are ignored. */
export function parseFilters(params: Params, defaults: Partial<Filters> = {}): Filters {
  const get = (key: string) => (Array.isArray(params[key]) ? params[key][0] : params[key]);
  const min = Number(get("min"));
  return {
    q: get("q")?.slice(0, 100) ?? "",
    medium: oneOf(MEDIUMS, get("type")) ?? defaults.medium ?? null,
    format: oneOf(FORMATS, get("format")),
    status: oneOf(STATUSES, get("status")) ?? defaults.status ?? null,
    genre: get("genre") ?? null,
    minRating: min >= 1 && min <= 10 ? min : null,
    sort: oneOf(Object.keys(SORTS) as Sort[], get("sort")) ?? defaults.sort ?? "added",
    view: get("view") === "list" ? "list" : "grid",
  };
}

const compare: Record<Sort, (a: LibraryItem, b: LibraryItem) => number> = {
  added: (a, b) => b.addedAt.getTime() - a.addedAt.getTime(),
  title: (a, b) => a.title.localeCompare(b.title),
  release: (a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""),
  rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  priority: (a, b) => b.priority - a.priority,
};

export function applyFilters(items: LibraryItem[], f: Filters): LibraryItem[] {
  const needle = f.q.trim().toLowerCase();
  return items
    .filter(
      (item) =>
        (!needle || `${item.title} ${item.originalTitle ?? ""}`.toLowerCase().includes(needle)) &&
        (!f.medium || item.medium === f.medium) &&
        (!f.format || item.format === f.format) &&
        (!f.status || item.status === f.status) &&
        (!f.genre || item.genres.includes(f.genre)) &&
        (!f.minRating || (item.rating ?? 0) >= f.minRating),
    )
    .sort((a, b) => compare[f.sort](a, b) || compare.added(a, b));
}
