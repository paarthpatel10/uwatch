import Link from "next/link";
import { Poster, tint } from "@/components/media/poster";
import { RatingTag } from "@/components/media/rating";
import { StatusTag } from "@/components/media/status";
import { kindLabel } from "@/domain/media";
import { isSingle } from "@/domain/progress";
import { EpisodeStrip } from "@/features/tracking/episode-strip";
import { positionText } from "@/features/tracking/labels";
import { formatDate } from "@/lib/dates";
import type { LibraryItem } from "@/services/library/types";

export function LibraryTable({ items }: { items: LibraryItem[] }) {
  return (
    <table className="w-full border-collapse text-sm">
      <thead className="text-left text-faint">
        <tr className="border-b border-line [&>th]:pr-4 [&>th]:pb-2.5 [&>th]:font-normal">
          <th scope="col">Title</th>
          <th scope="col" className="hidden md:table-cell">Status</th>
          <th scope="col" className="hidden w-56 lg:table-cell">Progress</th>
          <th scope="col">Rating</th>
          <th scope="col" className="hidden sm:table-cell">Added</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr
            key={item.mediaId}
            className="tinted relative border-b border-line/50 transition-colors hover:bg-surface [&>td]:py-2.5 [&>td]:pr-4"
            style={tint(item.accent)}
          >
            <td>
              <div className="flex items-center gap-3.5">
                <Poster title={item.title} url={item.posterUrl} accent={item.accent} sizes="40px" className="w-10 shrink-0 rounded" />
                <div className="min-w-0">
                  <Link
                    href={`/title/${item.mediaId}`}
                    className="line-clamp-1 text-[0.9375rem] font-medium after:absolute after:inset-0 after:content-['']"
                  >
                    {item.title}
                  </Link>
                  <span className="text-faint">
                    {kindLabel(item.medium, item.format)}
                    {item.year && `, ${item.year}`}
                  </span>
                </div>
              </div>
            </td>
            <td className="hidden text-muted md:table-cell">
              <StatusTag status={item.status} medium={item.medium} />
            </td>
            <td className="hidden text-muted lg:table-cell">
              {!isSingle(item) && (
                <>
                  {positionText(item)}
                  <EpisodeStrip item={item} size="sm" className="mt-1.5 h-1" />
                </>
              )}
            </td>
            <td>{item.rating === null ? <span className="text-faint">–</span> : <RatingTag value={item.rating} />}</td>
            <td className="hidden whitespace-nowrap text-muted sm:table-cell">{formatDate(item.addedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
