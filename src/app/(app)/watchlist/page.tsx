import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "Watchlist" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="Watchlist"
      path="/watchlist"
      searchParams={searchParams}
      statuses={["planned"]}
      sort="priority"
      empty={{
        title: "Your watchlist is empty",
        body: "Save titles here so you never have to wonder what's next.",
      }}
    />
  );
}
