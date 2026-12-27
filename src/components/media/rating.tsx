import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export const formatRating = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));

/** Averages always show one decimal, so a column of them lines up. */
export const formatAverage = (value: number | null) => (value === null ? "–" : value.toFixed(1));

export function RatingTag({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 font-medium text-ink", className)}>
      <Star className="size-3.5 fill-star text-star" aria-hidden />
      <span className="sr-only">Rated </span>
      {formatRating(value)}
    </span>
  );
}
