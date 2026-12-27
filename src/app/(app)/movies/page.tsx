import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "Movies" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="Movies"
      path="/movies"
      searchParams={searchParams}
      medium="film"
      empty={{
        title: "No movies yet",
        body: "Add one you've watched and give it a rating.",
      }}
    />
  );
}
