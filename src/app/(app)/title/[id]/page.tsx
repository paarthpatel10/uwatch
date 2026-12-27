import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ViewTransition, type ReactNode } from "react";
import { z } from "zod";
import { Backdrop, Poster, tint } from "@/components/media/poster";
import { Section } from "@/components/section";
import { kindLabel, unitLabel } from "@/domain/media";
import { isSingle } from "@/domain/progress";
import { ActivityList } from "@/features/history/activity-list";
import { TrackingPanel } from "@/features/title/tracking-panel";
import { dayKey, formatDate } from "@/lib/dates";
import { plural } from "@/lib/utils";
import { requireUser } from "@/services/auth/session";
import { getActivity } from "@/services/history";
import { getItem } from "@/services/library/queries";

type Props = { params: Promise<{ id: string }> };

async function load({ params }: Props) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return null;
  return getItem((await requireUser()).id, id);
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: (await load(props))?.title ?? "Title not found" };
}

function runtime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;
}

export default async function TitlePage(props: Props) {
  const item = await load(props);
  if (!item) notFound();
  const activity = await getActivity((await requireUser()).id, { mediaId: item.mediaId, limit: 12 });
  const single = isSingle(item);
  const length = [
    item.seasons.length > 1 && plural(item.seasons.length, "season"),
    !single && item.total && plural(item.total, unitLabel(item.medium), unitLabel(item.medium, 2)),
    item.runtimeMinutes && `${runtime(item.runtimeMinutes)}${single ? "" : " each"}`,
  ].filter(Boolean);
  const facts: [string, ReactNode][] = [
    ["Type", kindLabel(item.medium, item.format)],
    ["Released", item.year],
    ["Length", length.join(", ")],
    ["Genres", item.genres.join(", ")],
    ["Added", formatDate(item.addedAt)],
    ["Started", !single && item.startedAt && formatDate(item.startedAt)],
    [single ? "Watched" : "Finished", item.completedAt && formatDate(item.completedAt)],
  ];

  return (
    <div className="tinted relative isolate -mt-16" style={tint(item.accent)}>
      <div className="absolute inset-x-0 top-0 -z-10 h-[62vh] max-h-[640px]">
        <Backdrop backdropUrl={item.backdropUrl} posterUrl={item.posterUrl} className="backdrop-fade" />
        <div className="absolute inset-0 bg-gradient-to-t from-ground via-ground/55 to-ground/25" />
      </div>

      <div className="grid gap-x-10 gap-y-8 px-4 pt-32 md:grid-cols-[220px_minmax(0,1fr)] md:px-8 md:pt-60 xl:grid-cols-[260px_minmax(0,1fr)_17rem]">
        <div className="w-40 md:w-auto">
          <ViewTransition name={`poster-${item.mediaId}`} share="poster-morph" default="none">
            <Poster
              title={item.title}
              url={item.posterUrl}
              accent={item.accent}
              priority
              sizes="260px"
              className="shadow-2xl shadow-black/60"
            />
          </ViewTransition>
        </div>

        <div className="min-w-0">
          {item.originalTitle && <p className="mb-2 text-muted">{item.originalTitle}</p>}
          <h1 className="title-face text-[clamp(2.75rem,5.5vw,4.75rem)]">{item.title}</h1>
          {item.overview && <Overview text={item.overview} />}
          <div className="mt-9">
            <TrackingPanel
              item={item}
              reviewedOn={item.reviewedAt && formatDate(item.reviewedAt)}
              dates={{
                started: item.startedAt && dayKey(item.startedAt),
                completed: item.completedAt && dayKey(item.completedAt),
                today: dayKey(new Date()),
              }}
            />
          </div>
        </div>

        <aside className="flex flex-col gap-10 md:col-span-2 md:grid md:grid-cols-2 xl:col-span-1 xl:flex xl:pt-3">
          <dl className="grid grid-cols-[5.5rem_1fr] content-start gap-y-2.5 text-sm">
            {facts.map(
              ([label, value]) =>
                value && (
                  <div key={label} className="contents">
                    <dt className="text-faint">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ),
            )}
          </dl>
          {item.notes && (
            <Section title="Note">
              <p className="whitespace-pre-line text-muted">{item.notes}</p>
            </Section>
          )}
          {activity.length > 0 && (
            <Section title="Activity">
              <ActivityList activity={activity} compact />
            </Section>
          )}
        </aside>
      </div>
    </div>
  );
}

function Overview({ text }: { text: string }) {
  if (text.length < 420) return <p className="mt-5 max-w-prose whitespace-pre-line text-ink/85">{text}</p>;
  return (
    <details className="group mt-5 max-w-prose text-ink/85">
      <summary className="cursor-pointer list-none">
        <span className="line-clamp-4 group-open:line-clamp-none group-open:whitespace-pre-line">{text}</span>
        <span className="mt-1 inline-block text-sm text-muted underline underline-offset-4 group-open:hidden">Read more</span>
      </summary>
    </details>
  );
}
