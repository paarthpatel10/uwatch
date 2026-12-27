"use server";

import { refresh, revalidatePath } from "next/cache";
import type { Status } from "@/domain/media";
import type { ActionResult } from "@/features/library/actions";
import { requireUser } from "@/services/auth/session";
import { importEntries, type ImportResult, type Lookup } from "@/services/import";
import { readList, type ReadList } from "@/services/import/read";
import { LibraryError } from "@/services/library/commands";
import { fetchByImdbIds, fetchByMalIds, isMovieSearchReady } from "@/services/metadata";
import { ProviderError } from "@/services/metadata/http";

export interface ImportPreview {
  source: ReadList["source"];
  total: number;
  rated: number;
  finished: number;
  finishedWithDate: number;
  shows: number;
  skipped: string[];
  statuses: Partial<Record<Status, number>>;
}

async function readFile(form: FormData): Promise<ReadList> {
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new LibraryError("Choose a file first.");
  if (file.size > 10 * 1024 * 1024) throw new LibraryError("That file is over 10 MB, which is too big for a list export.");
  const list = readList(new Uint8Array(await file.arrayBuffer()));
  if (list.source === "IMDb" && !isMovieSearchReady()) {
    throw new LibraryError("Importing from IMDb needs a free TMDB key, to look up each title. The README shows how to add one.");
  }
  return list;
}

function failure(error: unknown): { ok: false; message: string } {
  if (error instanceof LibraryError) return { ok: false, message: error.message };
  if (error instanceof ProviderError) return { ok: false, message: `${error.message} Nothing was imported.` };
  console.error(error);
  return { ok: false, message: "The import didn't finish, so nothing was changed. Try again." };
}

export async function previewImportAction(form: FormData): Promise<ActionResult<ImportPreview>> {
  try {
    await requireUser();
    const { source, entries, skipped } = await readFile(form);
    const statuses: ImportPreview["statuses"] = {};
    for (const { status } of entries) statuses[status] = (statuses[status] ?? 0) + 1;
    const finished = entries.filter((entry) => entry.status === "completed");
    return {
      ok: true,
      data: {
        source,
        total: entries.length,
        rated: entries.filter((entry) => entry.rating !== null).length,
        finished: finished.length,
        finishedWithDate: finished.filter((entry) => entry.completedOn).length,
        shows: finished.filter((entry) => entry.medium === "television").length,
        skipped,
        statuses,
      },
    };
  } catch (error) {
    return failure(error);
  }
}

const lookup: Lookup = async (entries) => {
  const found: Awaited<ReturnType<Lookup>> = new Map();
  for (const medium of ["anime", "manga"] as const) {
    const ids = entries.flatMap((entry) => (entry.medium === medium && entry.malId ? [entry.malId] : []));
    if (ids.length === 0) continue;
    for (const [malId, details] of await fetchByMalIds(medium, ids)) found.set(`mal:${medium}:${malId}`, details);
  }
  const fromImdb = entries.flatMap(({ imdbId, title, year, medium, genres }) =>
    imdbId ? [{ imdbId, title, year, film: medium === "film", animated: genres.includes("Animation") }] : [],
  );
  if (fromImdb.length > 0) {
    for (const [imdbId, details] of await fetchByImdbIds(fromImdb)) found.set(`imdb:${imdbId}`, details);
  }
  return found;
};

export async function runImportAction(form: FormData): Promise<ActionResult<ImportResult>> {
  try {
    const user = await requireUser();
    const { source, entries } = await readFile(form);
    const undated = source === "IMDb" && form.get("ratedDates") !== "on";
    const data = await importEntries(
      user.id,
      undated ? entries.map((entry) => ({ ...entry, completedOn: null })) : entries,
      { updateExisting: form.get("update") === "on", lookup },
    );
    revalidatePath("/", "layout");
    refresh();
    return { ok: true, data };
  } catch (error) {
    return failure(error);
  }
}
