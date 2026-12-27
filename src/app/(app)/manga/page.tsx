import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "Manga" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="Manga"
      path="/manga"
      searchParams={searchParams}
      medium="manga"
      empty={{
        title: "No manga yet",
        body: "Add a series to keep track of the chapter you're on.",
      }}
    />
  );
}
