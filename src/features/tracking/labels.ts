import { singleDoneLabel, unitLabel } from "@/domain/media";
import { advance, countedSeasons, isSingle, type Position } from "@/domain/progress";
import { shapeOf, type LibraryItem } from "@/services/library/types";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "Season 2, episode 4 of 10" */
export function positionText(item: LibraryItem): string {
  if (isSingle(item)) return item.units > 0 ? singleDoneLabel(item.medium) : "Not started";
  if (item.units === 0) return "Not started";
  const unit = unitLabel(item.medium);
  const { season, episode } = item.position;
  if (season === null) return `${capitalize(unit)} ${episode}${item.total ? ` of ${item.total}` : ""}`;
  const count = item.seasons.find((s) => s.number === season)?.episodeCount;
  return `Season ${season}, ${unit} ${episode}${count ? ` of ${count}` : ""}`;
}

export const isCaughtUp = (item: LibraryItem) => item.total !== null && item.units >= item.total;

export function nextPosition(item: LibraryItem): Position | null {
  return isCaughtUp(item) ? null : advance(shapeOf(item), item.position, 1);
}

/** The next thing to watch, long ("season 2, episode 5") or short ("S2 E5"). */
export function nextText(item: LibraryItem, short = false): string | null {
  const next = nextPosition(item);
  if (!next) return null;
  if (short) {
    if (next.season !== null) return `S${next.season} E${next.episode}`;
    return `${item.medium === "manga" ? "Ch" : "Ep"} ${next.episode}`;
  }
  const unit = `${unitLabel(item.medium)} ${next.episode}`;
  const changesSeason = countedSeasons(item).length > 1 && next.season !== item.position.season;
  return changesSeason ? `season ${next.season}, ${unit}` : unit;
}
