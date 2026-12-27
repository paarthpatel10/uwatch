import type { Metadata } from "next";
import { PageHeader } from "@/components/section";
import { ImportForm } from "@/features/import/import-form";

export const metadata: Metadata = { title: "Import" };
// Matching a long list with AniList takes a while.
export const maxDuration = 120;

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import your lists" note="Bring over what you've already tracked on MyAnimeList or rated on IMDb." />
      <div className="grid gap-12 px-4 md:px-8 xl:grid-cols-[minmax(0,42rem)_18rem]">
        <ImportForm />
        <aside className="text-sm text-muted">
          <h2 className="heading-face mb-3 text-xl text-ink">From MyAnimeList</h2>
          <ol className="list-decimal space-y-2 pl-4">
            <li>
              Open{" "}
              <a href="https://myanimelist.net/panel.php?go=export" target="_blank" rel="noreferrer" className="text-ink underline underline-offset-4">
                MyAnimeList&apos;s export page
              </a>{" "}
              and sign in.
            </li>
            <li>Pick anime or manga, then export.</li>
            <li>Choose the downloaded file here. Do it again for your other list.</li>
          </ol>
          <h2 className="heading-face mt-8 mb-3 text-xl text-ink">From IMDb</h2>
          <ol className="list-decimal space-y-2 pl-4">
            <li>Open Your ratings from your IMDb profile menu.</li>
            <li>Press Export, and wait for the file to be ready.</li>
            <li>Choose the .csv here. Your watchlist export works too.</li>
          </ol>
          <p className="mt-8">Changed something there later? Export again and turn on “Update titles I already have”.</p>
        </aside>
      </div>
    </>
  );
}
