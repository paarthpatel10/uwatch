import Link from "next/link";
import { Poster } from "@/components/media/poster";
import { dayKey, formatDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { Activity } from "@/services/history";
import { describeActivity } from "./describe";

/** A day-by-day timeline. `compact` drops the artwork for a title's own page. */
export function ActivityList({ activity, compact }: { activity: Activity[]; compact?: boolean }) {
  const days = new Map<string, Activity[]>();
  for (const entry of activity) {
    const key = dayKey(entry.date);
    days.set(key, [...(days.get(key) ?? []), entry]);
  }
  return (
    <ol className="relative border-l border-line pl-5">
      {[...days].map(([key, entries]) => (
        <li key={key} className="relative pb-6 last:pb-0">
          <span className="absolute top-1.5 -left-[25px] size-[9px] rounded-full bg-faint ring-4 ring-ground" aria-hidden />
          <h3 className="mb-2.5 text-sm text-faint">{formatDay(entries[0]!.date)}</h3>
          <ul className={cn("flex flex-col", compact ? "gap-1" : "gap-3")}>
            {entries.map((entry) => (
              <li key={entry.id}>
                {compact ? (
                  describeActivity(entry)
                ) : (
                  <Link href={`/title/${entry.mediaId}`} className="group flex items-center gap-3.5">
                    <Poster title={entry.title} url={entry.posterUrl} accent={entry.accent} sizes="40px" className="w-10 shrink-0 rounded" />
                    <span className="min-w-0">
                      <span className="line-clamp-1 font-medium underline-offset-4 group-hover:underline">{entry.title}</span>
                      <span className="block text-sm text-muted">{describeActivity(entry)}</span>
                    </span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
