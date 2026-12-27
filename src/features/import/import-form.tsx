"use client";

import { FileUp, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { STATUSES, statusLabel } from "@/domain/media";
import { cn, plural } from "@/lib/utils";
import type { ImportResult } from "@/services/import";
import { previewImportAction, runImportAction, type ImportPreview } from "./actions";

const OFFLINE = "Couldn't reach the app. Nothing was changed.";

export function ImportForm() {
  const [file, setFile] = useState<File | null>(null);
  const [update, setUpdate] = useState(false);
  const [ratedDates, setRatedDates] = useState(true);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [pending, start] = useTransition();

  function form(chosen: File) {
    const data = new FormData();
    data.set("file", chosen);
    if (update) data.set("update", "on");
    if (ratedDates) data.set("ratedDates", "on");
    return data;
  }

  function choose(chosen: File | undefined) {
    if (!chosen) return;
    setFile(chosen);
    setPreview(null);
    setResult(null);
    setError(null);
    start(async () => {
      const outcome = await previewImportAction(form(chosen)).catch(() => null);
      if (outcome?.ok) setPreview(outcome.data);
      else setError(outcome?.message ?? OFFLINE);
    });
  }

  function run() {
    if (!file) return;
    setError(null);
    start(async () => {
      const outcome = await runImportAction(form(file)).catch(() => null);
      if (outcome?.ok) setResult(outcome.data);
      else setError(outcome?.message ?? OFFLINE);
    });
  }

  if (result && preview) return (
      <Done
        result={result}
        source={preview.source}
        onAgain={() => {
          setResult(null);
          setPreview(null);
          setFile(null);
        }}
      />
    );

  return (
    <div className="flex flex-col gap-8">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (!pending) choose(event.dataTransfer.files[0]);
        }}
        className={cn(
          "flex cursor-pointer items-center gap-4 rounded-lg border border-dashed border-line px-5 py-7 transition-colors focus-within:border-accent hover:border-faint",
          dragging && "border-accent bg-surface",
        )}
      >
        <FileUp className="size-6 shrink-0 text-watching" aria-hidden />
        <span className="min-w-0">
          <span className="block truncate font-medium">{file ? file.name : "Choose your export file"}</span>
          <span className="text-sm text-faint">{file ? "Choose a different file" : "Or drop it here. A .xml.gz from MyAnimeList or a .csv from IMDb."}</span>
        </span>
        <input
          type="file"
          accept=".gz,.xml,.csv,application/gzip,text/xml,text/csv"
          disabled={pending}
          className="sr-only"
          onChange={(event) => {
            choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </label>

      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}

      {preview && (
        <section aria-label="What's in the file">
          <h2 className="title-face text-4xl">
            {plural(preview.total, "title")} from {preview.source}
          </h2>
          <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-muted">
            {STATUSES.map((status) =>
              preview.statuses[status] ? (
                <li key={status}>
                  <span className="font-medium text-ink">{preview.statuses[status]}</span> {statusLabel(status).toLowerCase()}
                </li>
              ) : null,
            )}
            <li>
              <span className="font-medium text-ink">{preview.rated}</span> rated
            </li>
          </ul>
          {preview.source === "IMDb" && (
            <p className="mt-4 max-w-prose text-muted">
              IMDb keeps ratings, not progress, so everything you rated counts as watched
              {preview.shows > 0 && `, including every episode of ${plural(preview.shows, "show")}`}. If you&apos;re still partway
              through one, set your place on its page.
            </p>
          )}
          {preview.skipped.length > 0 && (
            <p className="mt-4 max-w-prose text-muted">
              {plural(preview.skipped.length, "entry", "entries")} will be left out, because only whole titles can be tracked:{" "}
              {preview.skipped.slice(0, 12).join(", ")}
              {preview.skipped.length > 12 && ` and ${preview.skipped.length - 12} more`}.
            </p>
          )}
          {preview.source === "MyAnimeList" && preview.finishedWithDate < preview.finished && (
            <p className="mt-4 max-w-prose text-muted">
              {plural(preview.finished - preview.finishedWithDate, "finished title")} in this file {preview.finished - preview.finishedWithDate === 1 ? "has" : "have"} no
              finish date. They&apos;ll count as completed but stay out of your history and monthly statistics. You can
              add a date on any title&apos;s page.
            </p>
          )}
          {preview.source === "IMDb" && preview.finishedWithDate > 0 && (
            <label className="mt-6 flex items-start gap-3">
              <input type="checkbox" checked={ratedDates} onChange={(event) => setRatedDates(event.target.checked)} disabled={pending} className="mt-1 size-4 accent-accent-strong" />
              <span>
                Use the day I rated a movie as the day I watched it
                <span className="block text-sm text-faint">
                  IMDb doesn&apos;t record when you watched something, so this is a best guess for {plural(preview.finishedWithDate, "movie")}. Days
                  when you rated more than three are left undated, since you were probably catching up.
                </span>
              </span>
            </label>
          )}
          <label className="mt-6 flex items-start gap-3">
            <input type="checkbox" checked={update} onChange={(event) => setUpdate(event.target.checked)} disabled={pending} className="mt-1 size-4 accent-accent-strong" />
            <span>
              Update titles I already have
              <span className="block text-sm text-faint">
                {preview.source === "IMDb" ? "Uses the file's score." : "Uses the file's status, progress and score."} Your reviews and notes are never touched. Leave this off to only add what&apos;s missing.
              </span>
            </span>
          </label>
          <Button variant="primary" size="lg" className="mt-6" disabled={pending} onClick={run}>
            {pending && <LoaderCircle className="animate-spin" />}
            {pending ? "Looking up each title. Up to a minute…" : `Import ${plural(preview.total, "title")}`}
          </Button>
        </section>
      )}
    </div>
  );
}

function Done({ result, source, onAgain }: { result: ImportResult; source: string; onAgain: () => void }) {
  return (
    <section aria-live="polite">
      <h2 className="title-face text-4xl">{plural(result.added + result.updated, "title")} imported</h2>
      <ul className="mt-4 flex flex-col gap-1 text-muted">
        <li>{result.added} added</li>
        {result.updated > 0 && <li>{result.updated} updated</li>}
        {result.kept > 0 && <li>{result.kept} already in your library, left as they were</li>}
      </ul>
      {result.unmatched.length > 0 && (
        <details className="mt-5 max-w-prose">
          <summary className="cursor-pointer text-muted hover:text-ink">
            {plural(result.unmatched.length, "title")} saved without artwork, because {source === "IMDb" ? "TMDB" : "AniList"} doesn&apos;t list {result.unmatched.length === 1 ? "it" : "them"}
          </summary>
          <ul className="mt-2 list-disc pl-5 text-sm text-muted">
            {result.unmatched.map((title) => (
              <li key={title}>{title}</li>
            ))}
          </ul>
        </details>
      )}
      <div className="mt-7 flex gap-3">
        <Button variant="primary" asChild>
          <Link href="/library">Open your library</Link>
        </Button>
        <Button onClick={onAgain}>Import another file</Button>
      </div>
    </section>
  );
}
