import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/section";
import { Button } from "@/components/ui/button";
import type { Medium, Status } from "@/domain/media";
import { SearchButton } from "@/features/search/search-button";
import { plural } from "@/lib/utils";
import { requireUser } from "@/services/auth/session";
import { getLibrary } from "@/services/library/queries";
import { FilterBar } from "./filter-bar";
import { applyFilters, parseFilters, type Sort } from "./filters";
import { LibraryTable } from "./library-table";
import { PosterGrid } from "./poster-card";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

interface Props {
  title: string;
  path: string;
  searchParams: SearchParams;
  medium?: Medium;
  /** Limits the page to these statuses and hides the status filter. */
  statuses?: Status[];
  sort?: Sort;
  empty: { title: string; body: string };
}

const PAGE = 72;

/** One view behind the library, each type page, the watchlist and in-progress. */
export async function LibraryView({ title, path, searchParams, medium, statuses, sort, empty }: Props) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const filters = parseFilters(params, { medium, sort });
  const scope = (await getLibrary(user.id)).filter(
    (item) => (!medium || item.medium === medium) && (!statuses || statuses.includes(item.status)),
  );
  if (scope.length === 0) {
    return (
      <>
        <PageHeader title={title} />
        <div className="px-4 md:px-8">
          <EmptyState {...empty}>
            <SearchButton>Add a title</SearchButton>
            <Button asChild>
              <Link href="/discover">See what&apos;s trending</Link>
            </Button>
          </EmptyState>
        </div>
      </>
    );
  }

  const statusCounts: Partial<Record<Status, number>> = {};
  for (const item of applyFilters(scope, { ...filters, status: null })) {
    statusCounts[item.status] = (statusCounts[item.status] ?? 0) + 1;
  }
  const items = applyFilters(scope, filters);
  const limit = Math.max(PAGE, Number(params.show) || 0);
  const more = new URLSearchParams(
    Object.entries(params).flatMap(([key, value]) => (typeof value === "string" ? [[key, value]] : [])),
  );
  more.set("show", String(limit + PAGE));

  return (
    <>
      <PageHeader title={title} note={plural(scope.length, "title")} />
      <FilterBar
        filters={filters}
        lockedMedium={medium}
        hideStatus={Boolean(statuses)}
        statusCounts={statusCounts}
        genres={[...new Set(scope.flatMap((item) => item.genres))].sort()}
      />
      <div className="px-4 md:px-8">
        {items.length === 0 ? (
          <EmptyState title="Nothing matches" body="No title here fits those filters. Loosen one, or start over.">
            <Button asChild>
              <Link href={path}>Clear filters</Link>
            </Button>
          </EmptyState>
        ) : filters.view === "list" ? (
          <LibraryTable items={items.slice(0, limit)} />
        ) : (
          <PosterGrid items={items.slice(0, limit)} />
        )}
        {items.length > limit && (
          <div className="mt-10 text-center">
            <Button asChild>
              <Link href={`${path}?${more}`} scroll={false}>
                Show {Math.min(PAGE, items.length - limit)} more
              </Link>
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
