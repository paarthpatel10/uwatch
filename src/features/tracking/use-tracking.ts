"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import type { Status } from "@/domain/media";
import { percentComplete, unitsFromPosition, type Position } from "@/domain/progress";
import { changePosition, changeStatus, logRewatch, type TrackingState } from "@/domain/transitions";
import {
  addRewatchAction,
  setPositionAction,
  setPriorityAction,
  setRatingAction,
  setStatusAction,
  type ActionResult,
} from "@/features/library/actions";
import { shapeOf, type LibraryItem } from "@/services/library/types";

/**
 * Shows each change straight away by running the same rules the server will,
 * then falls back to the saved state if the server disagrees.
 */
export function useTracking(saved: LibraryItem) {
  const [item, patch] = useOptimistic(saved, (current, change: Partial<LibraryItem>) => ({ ...current, ...change }));
  const [pending, startTransition] = useTransition();
  const shape = shapeOf(item);

  function save(change: Partial<LibraryItem>, action: () => Promise<ActionResult>, done?: string) {
    startTransition(async () => {
      patch(change);
      const result = await action().catch(() => ({ ok: false as const, message: "Couldn't reach the app. Is it still running?" }));
      if (!result.ok) toast.error(result.message);
      else if (done) toast.success(done);
    });
  }

  const preview = (state: TrackingState): Partial<LibraryItem> => ({
    ...state,
    units: unitsFromPosition(shape, state.position),
    percent: percentComplete(shape, state.position),
  });

  return {
    item,
    pending,
    moveTo(position: Position) {
      const { state } = changePosition(shape, item, position, new Date());
      const finished = state.status === "completed" && item.status !== "completed";
      save(preview(state), () => setPositionAction(item.mediaId, position), finished ? `You finished ${item.title}` : undefined);
    },
    setStatus(status: Status) {
      save(preview(changeStatus(shape, item, status, new Date()).state), () => setStatusAction(item.mediaId, status));
    },
    setRating(rating: number | null) {
      save({ rating }, () => setRatingAction(item.mediaId, rating));
    },
    setPriority(priority: number) {
      save({ priority }, () => setPriorityAction(item.mediaId, priority));
    },
    addRewatch() {
      const { state } = logRewatch(shape, item, new Date());
      save(preview(state), () => addRewatchAction(item.mediaId), `Logged another watch of ${item.title}`);
    },
  };
}
