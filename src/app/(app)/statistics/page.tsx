import type { Metadata } from "next";
import Link from "next/link";
import { formatAverage } from "@/components/media/rating";
import { EmptyState, PageHeader, Section } from "@/components/section";
import { MEDIUMS, MEDIUM_LABELS } from "@/domain/media";
import type { SearchParams } from "@/features/library/library-view";
import { SearchButton } from "@/features/search/search-button";
import { YearChart } from "@/features/stats/year-chart";
import { requireUser } from "@/services/auth/session";
import { getLibrary } from "@/services/library/queries";
import { genreCounts, monthlyActivity, ratingSpread, summarize, yearlyTotals } from "@/services/stats";

export const metadata: Metadata = { title: "Statistics" };

const DOTS = { film: "bg-film", television: "bg-television", anime: "bg-anime", manga: "bg-manga" };

export default async function StatisticsPage({ searchParams }: { searchParams: SearchParams }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const [items, months] = await Promise.all([getLibrary(user.id), monthlyActivity(user.id)]);
  if (items.length === 0) {
    return (
      <>
        <PageHeader title="Statistics" />
        <div className="px-4 md:px-8">
          <EmptyState title="No numbers yet" body="Add a few titles and this page fills itself in.">
            <SearchButton>Add a title</SearchButton>
          </EmptyState>
        </div>
      </>
    );
  }

  const years = yearlyTotals(months);
  const year = years.find((y) => y.key === params.year)?.key ?? years.at(-1)?.key ?? String(new Date().getFullYear());
  const { finished, tracked, averages } = summarize(items);
  const spread = ratingSpread(items);
  const mostRated = Math.max(1, ...spread.map((s) => s.count));
  const genres = genreCounts(items);
  const topGenre = genres[0]?.count ?? 1;

  return (
    <>
      <PageHeader title={`Your ${year}`} note="What you watched and read, month by month.">
        {years.length > 1 && (
          <nav aria-label="Year" className="flex gap-1">
            {years.map((y) => (
              <Link
                key={y.key}
                href={`/statistics?year=${y.key}`}
                aria-current={y.key === year ? "page" : undefined}
                className="rounded-md px-3 py-1.5 text-muted hover:text-ink aria-[current]:bg-raised aria-[current]:text-ink"
              >
                {y.key}
              </Link>
            ))}
          </nav>
        )}
      </PageHeader>
      <div className="grid gap-x-14 gap-y-14 px-4 md:px-8 xl:grid-cols-2">
        <div className="xl:col-span-2">
          <YearChart year={year} months={months} />
        </div>

        <Section title="How you rate">
          <ol className="flex h-44 items-end">
            {spread.map(({ score, count }) => (
              <li key={score} className="flex h-full flex-1 flex-col items-center justify-end" title={`Rated ${score}: ${count}`}>
                <span className="mb-1 text-sm text-muted">{count > 0 && count}</span>
                <span
                  className="w-full max-w-6 rounded-t bg-star"
                  style={{ height: count ? `${(count / mostRated) * 68}%` : 0 }}
                  aria-hidden
                />
                <span className="w-full border-t border-line pt-1.5 text-center text-sm text-faint">{score}</span>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="What you go for">
          <ul className="flex flex-col gap-2.5">
            {genres.map(({ genre, count }) => (
              <li key={genre}>
                <Link href={`/library?genre=${encodeURIComponent(genre)}`} className="group grid grid-cols-[7.5rem_1fr] items-center gap-4 text-sm">
                  <span className="truncate text-muted group-hover:text-ink">{genre}</span>
                  <span className="flex items-center gap-2.5">
                    <span className="h-3.5 rounded-r bg-accent" style={{ width: `${(count / topGenre) * 88}%` }} aria-hidden />
                    {count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="All time" className="xl:col-span-2">
          <table className="w-full max-w-3xl text-left tabular-nums">
            <thead className="text-sm text-faint">
              <tr className="border-b border-line [&>th]:pb-2 [&>th]:font-normal [&>th:not(:first-child)]:text-right">
                <th scope="col">Type</th>
                <th scope="col">Tracked</th>
                <th scope="col">Finished</th>
                <th scope="col">Average rating</th>
              </tr>
            </thead>
            <tbody>
              {MEDIUMS.map((m) => (
                <tr key={m} className="border-b border-line/50 [&>td]:py-3 [&>td]:text-right">
                  <th scope="row" className="py-3 font-normal">
                    <span className={`mr-2.5 inline-block size-2 rounded-full ${DOTS[m]}`} aria-hidden />
                    {MEDIUM_LABELS[m].many}
                  </th>
                  <td>{tracked[m]}</td>
                  <td>{finished[m]}</td>
                  <td>{formatAverage(averages[m])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      </div>
    </>
  );
}
