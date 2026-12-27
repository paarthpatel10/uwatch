"use client";

import { Check, Plus } from "lucide-react";
import { singleDoneLabel } from "@/domain/media";
import { isSingle } from "@/domain/progress";
import { cn } from "@/lib/utils";
import type { LibraryItem } from "@/services/library/types";
import { nextPosition, nextText } from "./labels";
import { useTracking } from "./use-tracking";

/** One tap from any poster: the next episode, or the whole film. */
export function QuickAdvance({ item: saved, className }: { item: LibraryItem; className?: string }) {
  const { item, moveTo, setStatus } = useTracking(saved);
  const next = nextPosition(item);
  if (!next || item.status === "completed") return null;
  const single = isSingle(item);
  const label = single ? singleDoneLabel(item.medium) : nextText(item, true);
  const verb = item.medium === "manga" ? "read" : "watched";
  return (
    <button
      type="button"
      onClick={() => (single ? setStatus("completed") : moveTo(next))}
      aria-label={single ? `Mark ${item.title} ${verb}` : `Mark ${nextText(item)} of ${item.title} ${verb}`}
      className={cn(
        "flex h-9 items-center justify-center gap-1.5 rounded-md bg-ground/90 text-sm font-medium text-ink transition-colors hover:bg-accent-strong",
        className,
      )}
    >
      {single ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
      {label}
    </button>
  );
}
