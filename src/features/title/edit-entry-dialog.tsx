"use client";

import { CalendarDays } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Field, inputClass } from "@/components/ui/field";
import { singleDoneLabel, type Medium } from "@/domain/media";
import { editEntryAction } from "@/features/library/actions";

export interface EntryDates {
  /** Days as YYYY-MM-DD in the person's time zone, worked out on the server. */
  started: string | null;
  completed: string | null;
  today: string;
}

interface Props {
  mediaId: string;
  medium: Medium;
  single: boolean;
  finished: boolean;
  notes: string | null;
  dates: EntryDates;
}

export function EditEntryDialog(props: Props) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <CalendarDays /> Edit dates and note
        </Button>
      </DialogTrigger>
      <DialogContent title="Dates and note">
        <EntryForm {...props} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EntryForm({ mediaId, medium, single, finished, notes, dates, onDone }: Props & { onDone: () => void }) {
  const [started, setStarted] = useState(dates.started ?? "");
  const [completed, setCompleted] = useState(dates.completed ?? "");
  const [note, setNote] = useState(notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    start(async () => {
      const edit = { notes: note, startedOn: started || null, completedOn: completed || null };
      const result = await editEntryAction(mediaId, edit).catch(() => null);
      if (!result?.ok) return setError(result?.message ?? "Couldn't reach the app. Nothing was changed.");
      toast.success("Changes saved");
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {(!single || finished) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {!single && (
            <Field label="Started">
              {(field) => (
                <input {...field} type="date" max={dates.today} value={started} onChange={(e) => setStarted(e.target.value)} className={inputClass} />
              )}
            </Field>
          )}
          {finished && (
            <Field label={single ? singleDoneLabel(medium) : "Finished"} hint="History and statistics follow this date.">
              {(field) => (
                <input {...field} type="date" required={dates.completed !== null} max={dates.today} value={completed} onChange={(e) => setCompleted(e.target.value)} className={inputClass} />
              )}
            </Field>
          )}
        </div>
      )}
      <Field label="Note" hint="A reminder, like who recommended it or where you're watching.">
        {(field) => (
          <textarea {...field} rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
        )}
      </Field>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">Cancel</Button>
        </DialogClose>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
