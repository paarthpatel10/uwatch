import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "Anime" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="Anime"
      path="/anime"
      searchParams={searchParams}
      medium="anime"
      empty={{
        title: "No anime yet",
        body: "Series, films and specials all live here.",
      }}
    />
  );
}
