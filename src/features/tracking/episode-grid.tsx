"use client";

import { Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { unitLabel } from "@/domain/media";
import { advance, countedSeasons, unitsFromPosition, type Position } from "@/domain/progress";
import { cn } from "@/lib/utils";
import { shapeOf, type LibraryItem } from "@/services/library/types";

const MAX_CELLS = 120;

/** Every episode as a numbered cell. Pressing one means "I've watched up to here". */
export function EpisodeGrid({ item, onMove }: { item: LibraryItem; onMove: (position: Position) => void }) {
  const shape = shapeOf(item);
  const seasons = countedSeasons(item);
  const [picked, setPicked] = useState<number | null>(null);
  const season = seasons.find((s) => s.number === (picked ?? item.position.season)) ?? seasons[0];
  const count = season?.episodeCount ?? item.total;
  const unit = unitLabel(item.medium);
  const at = (episode: number): Position => ({ season: season?.number ?? item.position.season, episode });

  return (
    <div>
      {seasons.length > 1 && (
        <div role="group" aria-label="Season" className="mb-4 flex flex-wrap gap-1.5">
          {seasons.map((s) => {
            const done = unitsFromPosition(shape, { season: s.number, episode: s.episodeCount }) <= item.units;
            return (
              <button
                key={s.number}
                type="button"
                aria-pressed={s.number === season?.number}
                onClick={() => setPicked(s.number)}
                className="h-8 rounded-md px-3 text-sm text-muted transition-colors hover:text-ink aria-pressed:bg-ink/12 aria-pressed:text-ink"
              >
                Season {s.number}
                {done && <span className="ml-2 inline-block size-1.5 rounded-full bg-completed align-middle" title="Watched" />}
              </button>
            );
          })}
        </div>
      )}

      {count && count <= MAX_CELLS ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(2.5rem,1fr))] gap-1.5">
          {Array.from({ length: count }, (_, index) => {
            const episode = index + 1;
            const watched = unitsFromPosition(shape, at(episode)) <= item.units;
            const isLast = unitsFromPosition(shape, at(episode)) === item.units;
            return (
              <button
                key={episode}
                type="button"
                aria-pressed={watched}
                aria-label={
                  isLast ? `Unmark ${unit} ${episode}` : `Set progress to ${season ? `season ${season.number}, ` : ""}${unit} ${episode}`
                }
                // Pressing the latest episode again takes it back.
                onClick={() => {
                  setPicked(season?.number ?? null);
                  onMove(isLast ? at(episode - 1) : at(episode));
                }}
                className={cn(
                  "h-10 rounded-[5px] text-sm tabular-nums transition-colors",
                  watched
                    ? "bg-[var(--tint-lit)] font-semibold text-ground hover:brightness-110"
                    : "bg-ink/8 text-muted hover:bg-ink/20 hover:text-ink",
                )}
              >
                {episode}
              </button>
            );
          })}
        </div>
      ) : (
        <NumberStepper key={item.units} item={item} unit={unit} onMove={onMove} />
      )}
    </div>
  );
}

/** For long or open-ended runs, where typing a number beats finding cell 734. */
function NumberStepper({ item, unit, onMove }: { item: LibraryItem; unit: string; onMove: (position: Position) => void }) {
  const [value, setValue] = useState(String(item.position.episode));
  const commit = () => {
    const episode = Number.parseInt(value, 10);
    if (Number.isNaN(episode) || episode < 0) setValue(String(item.position.episode));
    else if (episode !== item.position.episode) onMove({ ...item.position, episode });
  };
  return (
    <div className="flex items-center gap-3">
      <Button
        size="icon"
        variant="glass"
        aria-label={`Back one ${unit}`}
        disabled={item.units === 0}
        onClick={() => onMove(advance(shapeOf(item), item.position, -1))}
      >
        <Minus />
      </Button>
      <label className="flex items-baseline gap-2 text-muted">
        <span className="sr-only">Current {unit}</span>
        <input
          inputMode="numeric"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => event.key === "Enter" && commit()}
          className="title-face w-28 rounded-md bg-ink/8 px-3 py-1.5 text-center text-4xl text-ink"
        />
        {item.total ? `of ${item.total} ${unitLabel(item.medium, item.total)}` : unitLabel(item.medium, 2)}
      </label>
      <Button
        size="icon"
        variant="glass"
        aria-label={`Forward one ${unit}`}
        disabled={item.total !== null && item.units >= item.total}
        onClick={() => onMove(advance(shapeOf(item), item.position, 1))}
      >
        <Plus />
      </Button>
    </div>
  );
}
