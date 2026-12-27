import type { Format, Medium, ReleaseStatus, Status } from "@/domain/media";
import type { MediaShape, Position, Season } from "@/domain/progress";

/** A title together with one person's relationship to it. What every screen renders. */
export interface LibraryItem {
  mediaId: string;
  title: string;
  originalTitle: string | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  accent: string | null;
  releaseDate: string | null;
  year: number | null;
  releaseStatus: ReleaseStatus | null;
  genres: string[];
  medium: Medium;
  format: Format;
  runtimeMinutes: number | null;
  totalUnits: number | null;
  seasons: Season[];
  status: Status;
  rating: number | null;
  position: Position;
  units: number;
  total: number | null;
  percent: number | null;
  rewatchCount: number;
  priority: number;
  notes: string | null;
  startedAt: Date | null;
  completedAt: Date | null;
  lastWatchedAt: Date | null;
  addedAt: Date;
  isSample: boolean;
}

export function shapeOf(item: Pick<LibraryItem, keyof MediaShape>): MediaShape {
  const { medium, format, totalUnits, releaseStatus, seasons } = item;
  return { medium, format, totalUnits, releaseStatus, seasons };
}
