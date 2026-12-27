import { Suspense } from "react";
import { Poster } from "@/components/media/poster";
import { SearchButton } from "@/features/search/search-button";
import { LoadSamplesButton } from "@/features/library/sample-banner";
import { trendingShelves } from "@/services/metadata";

async function PosterWall() {
  const posters = (await trendingShelves()).flatMap((shelf) => shelf.results).slice(0, 28);
  return posters.map((p) => <Poster key={`${p.ref.medium}-${p.ref.id}`} title={p.title} url={p.posterUrl} sizes="220px" />);
}

/** First run: a wall of what people are watching now, and one question. The question never waits for the wall. */
export function Welcome() {
  return (
    <section className="relative isolate -mt-16 flex min-h-dvh items-center overflow-hidden px-4 md:px-8">
      <div aria-hidden className="absolute -inset-x-10 -top-24 -z-20 grid rotate-[-6deg] grid-cols-4 gap-4 opacity-60 md:grid-cols-7">
        <Suspense>
          <PosterWall />
        </Suspense>
      </div>
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(to_right,#0c1020_18%,rgb(12_16_32/0.78)_60%,rgb(12_16_32/0.5))]" />
      <div className="max-w-xl">
        <h1 className="title-face text-[clamp(3.25rem,8vw,6.5rem)]">What are you watching?</h1>
        <p className="mt-5 max-w-md text-lg text-muted">
          Add the show you&apos;re halfway through, the film you loved, the manga you keep meaning to start.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <SearchButton size="lg">Add your first title</SearchButton>
          <LoadSamplesButton />
        </div>
      </div>
    </section>
  );
}
