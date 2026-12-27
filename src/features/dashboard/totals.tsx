import Link from "next/link";
import { formatAverage } from "@/components/media/rating";
import type { LibraryItem } from "@/services/library/types";
import { summarize } from "@/services/stats";

export function Totals({ items }: { items: LibraryItem[] }) {
  const { tracked, finished, average, ratedCount } = summarize(items);
  const figures = [
    { href: "/movies", value: finished.film, label: finished.film === 1 ? "movie watched" : "movies watched", dot: "bg-film" },
    { href: "/shows", value: tracked.television, label: tracked.television === 1 ? "show tracked" : "shows tracked", dot: "bg-television" },
    { href: "/anime", value: tracked.anime, label: "anime tracked", dot: "bg-anime" },
    { href: "/manga", value: tracked.manga, label: "manga tracked", dot: "bg-manga" },
    {
      href: "/statistics",
      value: formatAverage(average),
      label: ratedCount ? `average of ${ratedCount} ratings` : "no ratings yet",
      dot: "bg-star",
    },
  ];
  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-5 px-4 py-2 sm:grid-cols-3 md:px-8 lg:grid-cols-5">
      {figures.map((figure) => (
        <li key={figure.href}>
          <Link href={figure.href} className="group flex items-baseline gap-3">
            <span className="title-face text-5xl">{figure.value}</span>
            <span className="text-sm text-muted group-hover:text-ink">
              <span className={`mr-1.5 inline-block size-2 rounded-full ${figure.dot}`} aria-hidden />
              {figure.label}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
