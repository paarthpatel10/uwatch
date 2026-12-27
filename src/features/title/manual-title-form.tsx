"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { manualTitleSchema, type ManualTitleInput } from "@/domain/manual-title";
import {
  FORMATS_BY_MEDIUM,
  MEDIUMS,
  MEDIUM_LABELS,
  kindLabel,
  singleDoneLabel,
  statusLabel,
  type Format,
  type Medium,
  type Status,
} from "@/domain/media";
import type { ActionResult } from "@/features/library/actions";
import type { LibraryItem } from "@/services/library/types";

export const emptyTitle = (title: string, medium: Medium | null): ManualTitleInput => ({
  medium: medium ?? "film",
  format: FORMATS_BY_MEDIUM[medium ?? "film"][0]!,
  title,
  originalTitle: "",
  year: "",
  runtime: "",
  units: "",
  ongoing: false,
  genres: "",
  posterUrl: "",
  overview: "",
});

export const titleFromItem = (item: LibraryItem): ManualTitleInput => ({
  medium: item.medium,
  format: item.format,
  title: item.title,
  originalTitle: item.originalTitle ?? "",
  year: item.year?.toString() ?? "",
  runtime: item.runtimeMinutes?.toString() ?? "",
  units: item.seasons.length > 0 ? item.seasons.map((s) => s.episodeCount).join(", ") : (item.totalUnits?.toString() ?? ""),
  ongoing: item.releaseStatus === "ongoing",
  genres: item.genres.join(", "),
  posterUrl: item.posterUrl ?? "",
  overview: item.overview ?? "",
});

const formatName = (medium: Medium, format: Format) =>
  format === "series" ? (medium === "manga" ? "Series" : "Series with episodes") : kindLabel(medium, format);

interface Props {
  initial: ManualTitleInput;
  submitLabel: string;
  /** Asks where the title should go. Left out when editing one that already has a place. */
  withStatus?: boolean;
  onSave: (input: ManualTitleInput, status: Status) => Promise<ActionResult<unknown>>;
  onCancel: () => void;
  cancelLabel: string;
}

export function ManualTitleForm({ initial, submitLabel, withStatus, onSave, onCancel, cancelLabel }: Props) {
  const [values, setValues] = useState(initial);
  const [status, setStatus] = useState<Status>("planned");
  const [errors, setErrors] = useState<Partial<Record<keyof ManualTitleInput, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const { medium, format } = values;
  const formats = FORMATS_BY_MEDIUM[medium];
  const single = format === "movie" || (medium === "manga" && format === "special");
  const statuses: Status[] = single ? ["planned", "completed"] : ["planned", "watching", "completed", "on_hold", "dropped"];

  function set<K extends keyof ManualTitleInput>(key: K, value: ManualTitleInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    // Fields that no longer apply are hidden, so they mustn't be able to fail.
    const input = { ...values, units: format === "movie" ? "" : values.units, runtime: medium === "manga" ? "" : values.runtime };
    const parsed = manualTitleSchema.safeParse(input);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as keyof ManualTitleInput] ??= issue.message;
      setErrors(next);
      requestAnimationFrame(() => form.querySelector<HTMLElement>("[aria-invalid=true]")?.focus());
      return;
    }
    setFailure(null);
    start(async () => {
      const result = await onSave(input, statuses.includes(status) ? status : "planned").catch(() => null);
      if (!result?.ok) setFailure(result?.message ?? "Couldn't reach the app. Nothing was saved.");
    });
  }

  const text = (key: "title" | "originalTitle" | "year" | "runtime" | "units" | "genres" | "posterUrl", label: string, more?: { hint?: string; placeholder?: string; className?: string; numeric?: boolean }) => (
    <Field label={label} hint={more?.hint} error={errors[key]} className={more?.className}>
      {(field) => (
        <input
          {...field}
          value={values[key]}
          onChange={(event) => set(key, event.target.value)}
          placeholder={more?.placeholder}
          inputMode={more?.numeric ? "numeric" : undefined}
          className={inputClass}
        />
      )}
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type">
          {(field) => (
            <select
              {...field}
              value={medium}
              className={inputClass}
              onChange={(event) => {
                const next = event.target.value as Medium;
                setValues((v) => ({ ...v, medium: next, format: FORMATS_BY_MEDIUM[next][0]! }));
                setErrors({});
              }}
            >
              {MEDIUMS.map((m) => (
                <option key={m} value={m}>
                  {MEDIUM_LABELS[m].one}
                </option>
              ))}
            </select>
          )}
        </Field>
        {formats.length > 1 && (
          <Field label="Format" error={errors.format}>
            {(field) => (
              <select {...field} value={format} className={inputClass} onChange={(event) => set("format", event.target.value as Format)}>
                {formats.map((f) => (
                  <option key={f} value={f}>
                    {formatName(medium, f)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {text("title", "Title", { className: "sm:col-span-2" })}
        {withStatus && (
          <Field label="Add it as">
            {(field) => (
              <select
                {...field}
                value={statuses.includes(status) ? status : "planned"}
                className={inputClass}
                onChange={(event) => setStatus(event.target.value as Status)}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {single && s === "completed" ? singleDoneLabel(medium) : statusLabel(s, medium)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        )}
        {text("year", "Year", { numeric: true })}
        {format !== "movie" &&
          !single &&
          text("units", medium === "television" ? "Episodes in each season" : medium === "manga" ? "Chapters" : "Episodes", {
            hint: medium === "television" ? "Put a comma between seasons, like 10, 10, 8" : "Leave empty if you don't know",
          })}
        {medium !== "manga" && text("runtime", single ? "Length in minutes" : "Minutes per episode", { numeric: true })}
      </div>

      {!single && (
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={values.ongoing}
            onChange={(event) => set("ongoing", event.target.checked)}
            className="size-4 accent-accent-strong"
          />
          <span>
            Still releasing
            <span className="block text-sm text-faint">Reaching the latest {medium === "manga" ? "chapter" : "episode"} won&apos;t mark it completed.</span>
          </span>
        </label>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {text("genres", "Genres", { placeholder: "Drama, Comedy" })}
        {text("originalTitle", "Original title")}
        {text("posterUrl", "Poster image link", { className: "sm:col-span-2", hint: "Leave empty and the app designs one from the title." })}
        <Field label="Description" error={errors.overview} className="sm:col-span-2">
          {(field) => (
            <textarea {...field} rows={3} value={values.overview} onChange={(event) => set("overview", event.target.value)} className={inputClass} />
          )}
        </Field>
      </div>

      {failure && (
        <p role="alert" className="text-sm text-danger">
          {failure}
        </p>
      )}
      <div className="sticky bottom-0 -mx-6 -mb-6 flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
        <Button variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </Button>
      </div>
    </form>
  );
}
