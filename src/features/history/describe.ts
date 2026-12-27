import { unitLabel } from "@/domain/media";
import { plural } from "@/lib/utils";
import type { Activity } from "@/services/history";

export function describeActivity(a: Pick<Activity, "type" | "medium" | "format" | "units" | "season" | "episode">): string {
  const reads = a.medium === "manga";
  const past = reads ? "Read" : "Watched";
  const amount = plural(a.units, unitLabel(a.medium), unitLabel(a.medium, 2));
  switch (a.type) {
    case "added":
      return "Added to library";
    case "started":
      return reads ? "Started reading" : "Started watching";
    case "progress": {
      const place = `${a.season ? `season ${a.season}, ` : ""}${unitLabel(a.medium)} ${a.episode}`;
      return a.units === 1 ? `${past} ${place}` : `${past} ${amount}, up to ${place}`;
    }
    case "completed":
      return a.units > 1 ? `Finished, ${amount}` : a.format === "movie" ? past : "Finished";
    case "rewatch_started":
      return reads ? "Started rereading" : "Started rewatching";
    case "rewatched":
      return reads ? "Read again" : "Watched again";
    case "paused":
      return "Put on hold";
    case "dropped":
      return "Dropped";
  }
}
