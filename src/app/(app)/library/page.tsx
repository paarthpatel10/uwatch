import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "My library" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="My library"
      path="/library"
      searchParams={searchParams}
      empty={{
        title: "Your library is empty",
        body: "Search for something you've seen, or something you mean to.",
      }}
    />
  );
}
