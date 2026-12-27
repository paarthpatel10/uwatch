"use client";

import { LayoutGrid, List, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { FORMATS_BY_MEDIUM, MEDIUMS, MEDIUM_LABELS, STATUSES, statusLabel, type Medium, type Status } from "@/domain/media";
import { cn } from "@/lib/utils";
import { SORTS, type Filters } from "./filters";

interface Props {
  filters: Filters;
  /** Set on pages that are already about one type or status. */
  lockedMedium?: Medium;
  hideStatus?: boolean;
  statusCounts: Partial<Record<Status, number>>;
  genres: string[];
}

const FORMAT_LABELS = { movie: "Films", series: "Series", special: "Specials" } as const;

export function FilterBar({ filters, lockedMedium, hideStatus, statusCounts, genres }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [text, setText] = useState(filters.q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  function set(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    startTransition(() => router.replace(next.size ? `${pathname}?${next}` : pathname, { scroll: false }));
  }

  function search(value: string) {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => set({ q: value.trim() || null }), 220);
  }

  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  const formats = lockedMedium ? FORMATS_BY_MEDIUM[lockedMedium] : [];
  const active = ["q", "type", "format", "status", "genre", "min"].some((key) => params.has(key));
  const select =
    "h-9 max-w-44 rounded-md border border-line bg-surface pr-2 pl-2.5 text-sm text-muted transition-colors hover:border-faint hover:text-ink";

  return (
    <div className={cn("flex flex-col gap-4 px-4 pb-7 transition-opacity md:px-8", pending && "opacity-70")}>
      {!hideStatus && (
        <div role="group" aria-label="Status" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:px-0">
          {[null, ...STATUSES].map((status) => {
            const count = status ? (statusCounts[status] ?? 0) : total;
            if (status && count === 0 && filters.status !== status) return null;
            return (
              <button
                key={status ?? "all"}
                type="button"
                aria-pressed={filters.status === status}
                onClick={() => set({ status })}
                className="h-9 shrink-0 rounded-md px-3 text-sm text-muted transition-colors hover:text-ink aria-pressed:bg-raised aria-pressed:font-medium aria-pressed:text-ink"
              >
                {status ? statusLabel(status, lockedMedium) : "All"} <span className="ml-1 text-faint">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex h-9 min-w-52 flex-1 items-center gap-2.5 rounded-md border border-line bg-surface px-3 text-sm focus-within:border-accent sm:max-w-72">
          <Search className="size-4 text-faint" aria-hidden />
          <span className="sr-only">Filter by title</span>
          <input
            value={text}
            onChange={(event) => search(event.target.value)}
            placeholder="Filter by title"
            className="w-full bg-transparent outline-none placeholder:text-faint"
          />
        </label>
        {!lockedMedium && (
          <select aria-label="Type" className={select} value={filters.medium ?? ""} onChange={(e) => set({ type: e.target.value || null })}>
            <option value="">All types</option>
            {MEDIUMS.map((m) => (
              <option key={m} value={m}>
                {MEDIUM_LABELS[m].many}
              </option>
            ))}
          </select>
        )}
        {formats.length > 1 && (
          <select aria-label="Format" className={select} value={filters.format ?? ""} onChange={(e) => set({ format: e.target.value || null })}>
            <option value="">All formats</option>
            {formats.map((format) => (
              <option key={format} value={format}>
                {format === "special" && lockedMedium === "manga" ? "One-shots" : FORMAT_LABELS[format]}
              </option>
            ))}
          </select>
        )}
        <select aria-label="Genre" className={select} value={filters.genre ?? ""} onChange={(e) => set({ genre: e.target.value || null })}>
          <option value="">All genres</option>
          {genres.map((genre) => (
            <option key={genre}>{genre}</option>
          ))}
        </select>
        <select aria-label="Rating" className={select} value={filters.minRating ?? ""} onChange={(e) => set({ min: e.target.value || null })}>
          <option value="">Any rating</option>
          {[9, 8, 7, 6, 5].map((n) => (
            <option key={n} value={n}>
              {n} and up
            </option>
          ))}
        </select>
        {active && (
          <button
            type="button"
            onClick={() => {
              setText("");
              set({ q: null, type: null, format: null, status: null, genre: null, min: null });
            }}
            className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm text-muted hover:text-ink"
          >
            <X className="size-3.5" aria-hidden /> Clear filters
          </button>
        )}
        <div className="flex items-center gap-2 sm:ml-auto">
          <select aria-label="Sort by" className={select} value={filters.sort} onChange={(e) => set({ sort: e.target.value })}>
            {Object.entries(SORTS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <div role="group" aria-label="Layout" className="flex rounded-md border border-line bg-surface p-0.5">
            {([["grid", LayoutGrid], ["list", List]] as const).map(([view, Icon]) => (
              <button
                key={view}
                type="button"
                aria-label={view === "grid" ? "Grid" : "List"}
                aria-pressed={filters.view === view}
                onClick={() => set({ view: view === "list" ? "list" : null })}
                className="grid h-[30px] w-9 place-items-center rounded text-faint hover:text-ink aria-pressed:bg-raised aria-pressed:text-ink"
              >
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
