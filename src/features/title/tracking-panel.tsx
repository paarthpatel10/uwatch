"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { formatRating } from "@/components/media/rating";
import { STATUS_ICONS, STATUS_TEXT } from "@/components/media/status";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { PRIORITIES, STATUSES, singleDoneLabel, statusLabel, type Status } from "@/domain/media";
import { isSingle } from "@/domain/progress";
import { removeTitleAction } from "@/features/library/actions";
import { EpisodeGrid } from "@/features/tracking/episode-grid";
import { positionText } from "@/features/tracking/labels";
import { useTracking } from "@/features/tracking/use-tracking";
import { cn, plural } from "@/lib/utils";
import { hasFinished, type LibraryItem } from "@/services/library/types";
import { EditEntryDialog, type EntryDates } from "./edit-entry-dialog";
import { EditTitleDialog } from "./edit-title-dialog";
import { Review } from "./review";

interface Props {
  item: LibraryItem;
  dates: EntryDates;
  reviewedOn: string | null;
}

export function TrackingPanel({ item: saved, dates, reviewedOn }: Props) {
  const { item, moveTo, setStatus, setRating, setPriority, addRewatch } = useTracking(saved);
  const single = isSingle(item);
  const done = singleDoneLabel(item.medium);
  // A film is never half-tracked, so "watching" is only offered if it is already set.
  const singleOptions: Status[] = ["planned", "completed", "dropped"];
  const options = STATUSES.filter((s) => !single || singleOptions.includes(s) || s === item.status);

  return (
    <div className="flex flex-col gap-8">
      <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
        {options.map((status) => {
          const Icon = STATUS_ICONS[status];
          return (
            <button
              key={status}
              type="button"
              aria-pressed={item.status === status}
              onClick={() => setStatus(status)}
              className="flex h-10 items-center gap-2 rounded-md bg-ink/8 px-3.5 text-sm text-muted transition-colors hover:bg-ink/14 hover:text-ink aria-pressed:bg-ink aria-pressed:font-medium aria-pressed:text-ground"
            >
              <Icon className={cn("size-4", item.status !== status && STATUS_TEXT[status])} strokeWidth={2.25} aria-hidden />
              {single && status === "completed" ? done : statusLabel(status, item.medium)}
            </button>
          );
        })}
        {single && item.status === "completed" && (
          <Button variant="glass" onClick={addRewatch}>
            <RotateCcw /> {done} again
          </Button>
        )}
      </div>

      {item.status === "planned" && (
        <div role="group" aria-label="Priority" className="flex flex-wrap items-center gap-1">
          <span className="mr-2 text-sm text-faint">When?</span>
          {PRIORITIES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={item.priority === value}
              onClick={() => setPriority(value)}
              className="h-9 rounded-md px-3 text-sm text-muted transition-colors hover:text-ink aria-pressed:bg-ink/12 aria-pressed:text-ink"
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {!single && (
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <h2 className="heading-face text-2xl">{positionText(item)}</h2>
            {item.percent !== null && <span className="text-sm text-muted">{item.percent}%</span>}
          </div>
          <EpisodeGrid item={item} onMove={moveTo} />
        </section>
      )}

      <RatingControl key={item.rating ?? "none"} value={item.rating} onChange={setRating} />

      <Review mediaId={item.mediaId} title={item.title} review={item.review} writtenOn={reviewedOn} />

      <div className="flex flex-wrap items-center gap-1 border-t border-line/60 pt-5 text-sm text-faint">
        <EditEntryDialog
          mediaId={item.mediaId}
          medium={item.medium}
          single={single}
          finished={hasFinished(item)}
          notes={item.notes}
          dates={dates}
        />
        {item.isManual && <EditTitleDialog item={item} />}
        <span className="mr-auto px-3">{item.rewatchCount > 0 && `${done} again ${plural(item.rewatchCount, "time")}`}</span>
        <RemoveTitle mediaId={item.mediaId} title={item.title} />
      </div>
    </div>
  );
}

function RatingControl({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  const [draft, setDraft] = useState(value ?? 0);
  const commit = () => {
    if (draft > 0 && draft !== value) onChange(draft);
  };
  return (
    <section>
      <div className="flex items-end justify-between">
        <h2 className="heading-face text-2xl">Your rating</h2>
        <p className="title-face text-5xl" aria-hidden>
          {draft > 0 ? formatRating(draft) : <span className="text-faint">–</span>}
        </p>
      </div>
      <input
        type="range"
        className="rating mt-3"
        min={0.5}
        max={10}
        step={0.5}
        value={draft || 0.5}
        style={{ "--fill": `${draft ? ((draft - 0.5) / 9.5) * 100 : 0}%` } as React.CSSProperties}
        aria-label="Your rating"
        aria-valuetext={draft ? `${formatRating(draft)} out of 10` : "Not rated"}
        onChange={(event) => setDraft(Number(event.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
      />
      {value !== null && (
        <button type="button" onClick={() => onChange(null)} className="text-sm text-faint underline-offset-4 hover:text-ink hover:underline">
          Clear rating
        </button>
      )}
    </section>
  );
}

function RemoveTitle({ mediaId, title }: { mediaId: string; title: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="danger" size="sm">
          <Trash2 /> Remove from library
        </Button>
      </DialogTrigger>
      <DialogContent title={`Remove ${title}?`} description="Its progress, rating and history go with it. This can't be undone.">
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button>Keep it</Button>
          </DialogClose>
          <Button
            className="border-transparent bg-danger font-semibold text-ground hover:bg-danger/85"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const result = await removeTitleAction(mediaId);
                if (!result.ok) return void toast.error(result.message);
                toast.success(`Removed ${title}`);
                router.replace("/library");
              })
            }
          >
            Remove title
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
