import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "In progress" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="In progress"
      path="/watching"
      searchParams={searchParams}
      statuses={["watching", "rewatching", "on_hold"]}
      empty={{
        title: "Nothing on the go",
        body: "Start something from your watchlist and it will show up here.",
      }}
    />
  );
}
