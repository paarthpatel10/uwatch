"use client";

import { PenLine } from "lucide-react";
import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";
import { REVIEW_LIMIT } from "@/domain/media";
import { setReviewAction } from "@/features/library/actions";
import { cn } from "@/lib/utils";

interface Props {
  mediaId: string;
  title: string;
  review: string | null;
  writtenOn: string | null;
}

export function Review({ mediaId, title, review, writtenOn }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const headingId = useId();
  const editing = draft !== null;

  function save(text: string) {
    start(async () => {
      const result = await setReviewAction(mediaId, text).catch(() => null);
      // Keep the editor open on failure: nobody should lose what they wrote.
      if (!result?.ok) return void toast.error(result?.message ?? "Couldn't reach the app, so your review isn't saved yet.");
      setDraft(null);
      toast.success(text.trim() ? "Review saved" : "Review deleted");
    });
  }

  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id={headingId} className="heading-face text-2xl">
          Your review
        </h2>
        {review && !editing && (
          <Button size="sm" variant="ghost" onClick={() => setDraft(review)}>
            <PenLine /> Edit review
          </Button>
        )}
      </div>

      {editing ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            save(draft);
          }}
        >
          <textarea
            autoFocus
            aria-labelledby={headingId}
            value={draft}
            maxLength={REVIEW_LIMIT}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) save(draft);
            }}
            placeholder={`What did you think of ${title}?`}
            className={cn(inputClass, "field-sizing-content min-h-40 resize-y px-4 py-3 leading-relaxed")}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button type="submit" variant="primary" disabled={pending || draft.trim() === (review ?? "")}>
              {pending ? "Saving…" : "Save review"}
            </Button>
            <Button variant="ghost" disabled={pending} onClick={() => setDraft(null)}>
              Cancel
            </Button>
            {review && (
              <Button variant="danger" className="ml-auto" disabled={pending} onClick={() => save("")}>
                Delete review
              </Button>
            )}
          </div>
        </form>
      ) : review ? (
        <>
          <p className="max-w-prose text-[1.0625rem] leading-relaxed whitespace-pre-line text-ink/90">{review}</p>
          {writtenOn && <p className="mt-3 text-sm text-faint">Written {writtenOn}</p>}
        </>
      ) : (
        <button
          type="button"
          onClick={() => setDraft("")}
          className="flex w-full items-center gap-3 rounded-md border border-dashed border-line px-4 py-5 text-left text-muted transition-colors hover:border-faint hover:text-ink"
        >
          <PenLine className="size-4 shrink-0" aria-hidden />
          Write what you thought of it
        </button>
      )}
    </section>
  );
}
