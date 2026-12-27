import { unitLabel } from "@/domain/media";
import { countedSeasons } from "@/domain/progress";
import { cn } from "@/lib/utils";
import type { LibraryItem } from "@/services/library/types";
import { positionText } from "./labels";

const MAX_CELLS = 60;

/**
 * The signature of the app: one cell per episode, like frames on a strip of film.
 * Long runs that couldn't be told apart become a single bar.
 */
export function EpisodeStrip({ item, size = "md", className }: { item: LibraryItem; size?: "sm" | "md"; className?: string }) {
  const season = countedSeasons(item).find((s) => s.number === item.position.season);
  const total = season?.episodeCount ?? item.total;
  if (!total || total === 1) return null;
  const watched = season ? item.position.episode : item.units;
  const height = size === "md" ? "h-5" : "h-1.5";
  const limit = size === "md" ? MAX_CELLS : 28;

  return (
    <div
      role="progressbar"
      aria-label={`${unitLabel(item.medium, 2)} of ${item.title}`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={watched}
      aria-valuetext={positionText(item)}
      className={cn("flex w-full", height, size === "md" ? "gap-[3px]" : "gap-px", className)}
    >
      {total > limit ? (
        <span className="relative h-full w-full overflow-hidden rounded-[3px] bg-ink/18">
          <span
            className="absolute inset-y-0 left-0 rounded-[3px] bg-[var(--tint-lit)] transition-[width] duration-500"
            style={{ width: `${(watched / total) * 100}%` }}
          />
        </span>
      ) : (
        Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={cn(
              "relative h-full min-w-0 flex-1 overflow-hidden bg-ink/18",
              size === "md" ? "rounded-[3px]" : "rounded-[1px]",
              size === "md" && index === watched && "ring-1 ring-[var(--tint-lit)] ring-inset",
            )}
          >
            {index < watched && <span className="cell-fill absolute inset-0 bg-[var(--tint-lit)]" />}
          </span>
        ))
      )}
    </div>
  );
}
