import type { Metadata } from "next";
import { LibraryView, type SearchParams } from "@/features/library/library-view";

export const metadata: Metadata = { title: "TV shows" };

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <LibraryView
      title="TV shows"
      path="/shows"
      searchParams={searchParams}
      medium="television"
      empty={{
        title: "No shows yet",
        body: "Add one you're watching to keep your place in it.",
      }}
    />
  );
}
