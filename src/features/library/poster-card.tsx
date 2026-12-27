import Link from "next/link";
import { ViewTransition } from "react";
import { Poster, tint } from "@/components/media/poster";
import { RatingTag } from "@/components/media/rating";
import { StatusTag } from "@/components/media/status";
import { PRIORITIES, kindLabel } from "@/domain/media";
import { EpisodeStrip } from "@/features/tracking/episode-strip";
import { QuickAdvance } from "@/features/tracking/quick-advance";
import type { LibraryItem } from "@/services/library/types";

interface Props {
  item: LibraryItem;
  /** Off when the same title may appear twice on a page; a morph needs one match. */
  morph?: boolean;
  sizes?: string;
}

export function PosterCard({ item, morph = true, sizes = "(min-width: 768px) 190px, 45vw" }: Props) {
  const art = <Poster title={item.title} url={item.posterUrl} accent={item.accent} sizes={sizes} />;
  const active = item.status === "watching" || item.status === "rewatching" || item.status === "on_hold";
  return (
    <article className="tinted group relative" style={tint(item.accent)}>
      <div className="relative">
        {morph ? (
          <ViewTransition name={`poster-${item.mediaId}`} share="poster-morph" default="none">
            {art}
          </ViewTransition>
        ) : (
          art
        )}
        {active && (
          <div className="absolute inset-x-0 bottom-0 rounded-b-poster bg-gradient-to-t from-ground/90 to-transparent px-2.5 pt-8 pb-2.5">
            <EpisodeStrip item={item} size="sm" />
          </div>
        )}
      </div>
      <div className="mt-2.5">
        <h3 className="line-clamp-2 leading-snug font-medium">
          <Link href={`/title/${item.mediaId}`} className="after:absolute after:inset-0 after:content-['']">
            {item.title}
          </Link>
        </h3>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-sm text-faint">
          <span>{kindLabel(item.medium, item.format)}</span>
          {item.year && <span>{item.year}</span>}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted">
          <StatusTag status={item.status} medium={item.medium} />
          {item.status === "planned" && item.priority > 0 && (
            <span className="font-medium text-ink">{PRIORITIES.find((p) => p.value === item.priority)?.label}</span>
          )}
          {item.rating !== null && <RatingTag value={item.rating} />}
        </p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[2/3]">
        <QuickAdvance
          item={item}
          className="pointer-events-auto absolute top-2 right-2 px-2.5 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
        />
      </div>
    </article>
  );
}

export function PosterGrid({ items, morph }: { items: LibraryItem[]; morph?: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-[repeat(auto-fill,minmax(158px,1fr))] sm:gap-x-5">
      {items.map((item) => (
        <li key={item.mediaId}>
          <PosterCard item={item} morph={morph} />
        </li>
      ))}
    </ul>
  );
}
