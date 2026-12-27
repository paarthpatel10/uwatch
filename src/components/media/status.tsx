import { Bookmark, Check, Pause, Play, RotateCcw, X, type LucideIcon } from "lucide-react";
import { statusLabel, type Medium, type Status } from "@/domain/media";
import { cn } from "@/lib/utils";

export const STATUS_ICONS: Record<Status, LucideIcon> = {
  planned: Bookmark,
  watching: Play,
  completed: Check,
  on_hold: Pause,
  dropped: X,
  rewatching: RotateCcw,
};

export const STATUS_TEXT: Record<Status, string> = {
  planned: "text-planned",
  watching: "text-watching",
  completed: "text-completed",
  on_hold: "text-on_hold",
  dropped: "text-dropped",
  rewatching: "text-rewatching",
};

export function StatusTag({ status, medium, className }: { status: Status; medium?: Medium; className?: string }) {
  const Icon = STATUS_ICONS[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", className)}>
      <Icon className={cn("size-3.5", STATUS_TEXT[status])} strokeWidth={2.5} aria-hidden />
      {statusLabel(status, medium)}
    </span>
  );
}
