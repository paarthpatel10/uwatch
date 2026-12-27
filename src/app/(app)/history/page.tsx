import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/section";
import { Button } from "@/components/ui/button";
import { ActivityList } from "@/features/history/activity-list";
import type { SearchParams } from "@/features/library/library-view";
import { SearchButton } from "@/features/search/search-button";
import { requireUser } from "@/services/auth/session";
import { getActivity } from "@/services/history";

export const metadata: Metadata = { title: "History" };

const PAGE = 60;

export default async function HistoryPage({ searchParams }: { searchParams: SearchParams }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const page = Math.min(1000, Math.max(1, Math.floor(Number(params.page)) || 1));
  const rows = await getActivity(user.id, { limit: PAGE + 1, offset: (page - 1) * PAGE });
  return (
    <>
      <PageHeader title="History" note="Everything you've added, watched and finished, newest first." />
      <div className="max-w-2xl px-4 md:px-8">
        {rows.length === 0 ? (
          <EmptyState title="No history yet" body="Mark an episode watched and it will be recorded here.">
            <SearchButton>Add a title</SearchButton>
          </EmptyState>
        ) : (
          <ActivityList activity={rows.slice(0, PAGE)} />
        )}
        <div className="mt-8 flex gap-2">
          {page > 1 && (
            <Button asChild>
              <Link href={`/history?page=${page - 1}`}>Newer</Link>
            </Button>
          )}
          {rows.length > PAGE && (
            <Button asChild>
              <Link href={`/history?page=${page + 1}`}>Older</Link>
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
