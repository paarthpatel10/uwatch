import { Section } from "@/components/section";
import { NowWatching } from "@/features/dashboard/now-watching";
import { PosterRow } from "@/features/dashboard/poster-row";
import { Totals } from "@/features/dashboard/totals";
import { Welcome } from "@/features/dashboard/welcome";
import { ActivityList } from "@/features/history/activity-list";
import { requireUser } from "@/services/auth/session";
import { getActivity } from "@/services/history";
import { getLibrary } from "@/services/library/queries";
import type { LibraryItem } from "@/services/library/types";

const newest = (pick: (item: LibraryItem) => Date | null) => (a: LibraryItem, b: LibraryItem) =>
  (pick(b)?.getTime() ?? 0) - (pick(a)?.getTime() ?? 0);

export default async function DashboardPage() {
  const user = await requireUser();
  const items = await getLibrary(user.id);
  if (items.length === 0) return <Welcome />;

  const activity = await getActivity(user.id, { limit: 9 });
  const inProgress = items
    .filter((item) => item.status === "watching" || item.status === "rewatching")
    .sort(newest((item) => item.lastWatchedAt ?? item.startedAt));
  const watchlist = items
    .filter((item) => item.status === "planned")
    .sort((a, b) => b.priority - a.priority || newest((item) => item.addedAt)(a, b));
  const finished = items.filter((item) => item.completedAt).sort(newest((item) => item.lastWatchedAt));
  const recent = [...items].sort(newest((item) => item.addedAt));
  const featured = inProgress.length > 0 ? inProgress : watchlist.length > 0 ? watchlist : recent;

  return (
    <div className="flex flex-col gap-12">
      <NowWatching items={featured.slice(0, 6)} />
      <Totals items={items} />
      <div className="grid gap-12 px-4 md:px-8 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="flex min-w-0 flex-col gap-12">
          {watchlist.length > 0 && (
            <Section title="Up next" href="/watchlist" linkLabel="Open watchlist">
              <PosterRow items={watchlist.slice(0, 12)} />
            </Section>
          )}
          {finished.length > 0 && (
            <Section title="Recently finished" href="/library?status=completed" linkLabel="See all finished">
              <PosterRow items={finished.slice(0, 12)} />
            </Section>
          )}
          <Section title="Recently added" href="/library" linkLabel="Open library">
            <PosterRow items={recent.slice(0, 12)} />
          </Section>
        </div>
        <Section title="Lately" href="/history" linkLabel="Full history">
          <ActivityList activity={activity} />
        </Section>
      </div>
    </div>
  );
}
