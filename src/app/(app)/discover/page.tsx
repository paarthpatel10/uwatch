import type { Metadata } from "next";
import { Poster } from "@/components/media/poster";
import { EmptyState, PageHeader, Section } from "@/components/section";
import { kindLabel } from "@/domain/media";
import { AddButton } from "@/features/search/add-button";
import { requireUser } from "@/services/auth/session";
import { findInLibrary, getLibraryRefs, refKey } from "@/services/library/queries";
import { isMovieSearchReady, trendingShelves } from "@/services/metadata";

export const metadata: Metadata = { title: "Discover" };

export default async function DiscoverPage() {
  const user = await requireUser();
  const [shelves, refs] = await Promise.all([trendingShelves(), getLibraryRefs(user.id)]);
  return (
    <>
      <PageHeader
        title="Discover"
        note={isMovieSearchReady() ? undefined : "Trending movies and shows appear here once a free TMDB key is set up."}
      />
      <div className="flex flex-col gap-12 px-4 md:px-8">
        {shelves.length === 0 && (
          <EmptyState title="Nothing to show right now" body="The trending lists didn't load. Check your connection, then reload the page." />
        )}
        {shelves.map((shelf) => (
          <Section key={shelf.title} title={shelf.title}>
            <ul className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
              {shelf.results.map((result) => (
                <li key={refKey(result.ref)} className="flex w-40 shrink-0 snap-start flex-col">
                  <Poster title={result.title} url={result.posterUrl} sizes="160px" />
                  <h3 className="mt-2.5 line-clamp-2 leading-snug font-medium">{result.title}</h3>
                  <p className="mt-0.5 mb-2.5 text-sm text-faint">
                    {kindLabel(result.medium, result.format)}
                    {result.year && `, ${result.year}`}
                  </p>
                  <div className="mt-auto">
                    <AddButton result={result} mediaId={findInLibrary(refs, result)} />
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        ))}
      </div>
    </>
  );
}
