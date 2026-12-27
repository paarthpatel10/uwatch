import { PosterCard } from "@/features/library/poster-card";
import type { LibraryItem } from "@/services/library/types";

export function PosterRow({ items }: { items: LibraryItem[] }) {
  return (
    <ul className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      {items.map((item) => (
        <li key={item.mediaId} className="w-36 shrink-0 snap-start md:w-40">
          <PosterCard item={item} morph={false} sizes="160px" />
        </li>
      ))}
    </ul>
  );
}
