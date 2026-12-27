"use client";

import { Check, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Backdrop, Poster, tint } from "@/components/media/poster";
import { Button } from "@/components/ui/button";
import { isSingle } from "@/domain/progress";
import { EpisodeStrip } from "@/features/tracking/episode-strip";
import { isCaughtUp, nextPosition, nextText, positionText } from "@/features/tracking/labels";
import { useTracking } from "@/features/tracking/use-tracking";
import type { LibraryItem } from "@/services/library/types";

/** The dashboard opens on whatever you're in the middle of, ready for the next episode. */
export function NowWatching({ items }: { items: LibraryItem[] }) {
  const [selectedId, setSelectedId] = useState(items[0]?.mediaId);
  const selected = items.find((item) => item.mediaId === selectedId) ?? items[0];
  if (!selected) return null;
  return (
    <section
      aria-label="Pick up where you left off"
      className="tinted relative isolate -mt-16 flex min-h-[540px] flex-col justify-end overflow-hidden px-4 pt-28 pb-8 md:min-h-[600px] md:px-8"
      style={tint(selected.accent)}
    >
      <Backdrop backdropUrl={selected.backdropUrl} posterUrl={selected.posterUrl} className="backdrop-fade -z-20" />
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgb(12_16_32/0.85),rgb(12_16_32/0.3)_55%,transparent)]" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-gradient-to-t from-ground via-ground/55 to-transparent" />

      <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <Feature key={selected.mediaId} saved={selected} />
        {items.length > 1 && (
          <div role="group" aria-label="In progress" className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 py-1 lg:mx-0 lg:px-1">
            {items.map((item) => (
              <button
                key={item.mediaId}
                type="button"
                aria-pressed={item === selected}
                aria-label={item.title}
                onClick={() => setSelectedId(item.mediaId)}
                className="w-[68px] shrink-0 rounded-poster opacity-55 transition duration-200 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-[var(--tint-lit)] aria-pressed:ring-offset-2 aria-pressed:ring-offset-ground"
              >
                <Poster title={item.title} url={item.posterUrl} accent={item.accent} sizes="68px" />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Feature({ saved }: { saved: LibraryItem }) {
  const { item, moveTo, setStatus } = useTracking(saved);
  const next = nextPosition(item);
  const verb = item.medium === "manga" ? "read" : "watched";
  return (
    <div className="w-full max-w-2xl min-w-0">
      {item.originalTitle && <p className="mb-2 text-muted">{item.originalTitle}</p>}
      <h1 className="title-face text-[clamp(2.75rem,6.2vw,5.25rem)]">{item.title}</h1>
      <p className="mt-5 mb-2.5 flex items-baseline justify-between gap-4">
        <span className="font-medium">{positionText(item)}</span>
        {item.percent !== null && !isSingle(item) && (
          <span className="text-sm text-muted">
            {item.percent}% {item.seasons.length > 1 ? "of the show" : "done"}
          </span>
        )}
      </p>
      <EpisodeStrip item={item} />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {item.status === "planned" ? (
          <Button variant="primary" size="lg" onClick={() => setStatus("watching")}>
            <Play className="fill-current" /> Start {item.medium === "manga" ? "reading" : "watching"}
          </Button>
        ) : next ? (
          <Button
            variant="primary"
            size="lg"
            onClick={() => (isSingle(item) ? setStatus("completed") : moveTo(next))}
          >
            <Check strokeWidth={2.75} />
            {isSingle(item) ? `Mark ${verb}` : `Mark ${nextText(item)} ${verb}`}
          </Button>
        ) : (
          isCaughtUp(item) && <p className="text-muted">You&apos;re caught up. New {item.medium === "manga" ? "chapters" : "episodes"} will show here.</p>
        )}
        <Button variant="glass" size="lg" asChild>
          <Link href={`/title/${item.mediaId}`}>Open title</Link>
        </Button>
      </div>
    </div>
  );
}
