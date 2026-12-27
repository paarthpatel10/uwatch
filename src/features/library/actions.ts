"use server";

import { refresh, revalidatePath } from "next/cache";
import { z } from "zod";
import { manualTitleSchema, toTitleDetails, type ManualTitleInput } from "@/domain/manual-title";
import { MEDIUMS, STATUSES } from "@/domain/media";
import { REVIEW_LIMIT } from "@/domain/media";
import { requireUser } from "@/services/auth/session";
import * as commands from "@/services/library/commands";
import { fetchDetails } from "@/services/metadata";
import { ProviderError } from "@/services/metadata/http";
import { PROVIDERS } from "@/services/metadata/types";
import { clearSamples, loadSamples } from "@/services/samples";

export type ActionResult<T = void> = { ok: true; data: T } | { ok: false; message: string };

const id = z.uuid();
const status = z.enum(STATUSES);
const position = z.object({
  season: z.number().int().min(1).max(1000).nullable(),
  episode: z.number().int().min(0).max(100_000),
});
const rating = z.number().min(0.5).max(10).multipleOf(0.5).nullable();
const ref = z.object({ provider: z.enum(PROVIDERS), medium: z.enum(MEDIUMS), id: z.number().int().positive() });

async function run<T>(work: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const user = await requireUser();
    const data = await work(user.id);
    revalidatePath("/", "layout");
    refresh();
    return { ok: true, data };
  } catch (error) {
    if (error instanceof commands.LibraryError || error instanceof ProviderError) {
      return { ok: false, message: error.message };
    }
    if (error instanceof z.ZodError) return { ok: false, message: "That value isn't valid." };
    console.error(error);
    return { ok: false, message: "That change wasn't saved. Try again." };
  }
}

export const setStatusAction = async (mediaId: string, to: string) =>
  run((userId) => commands.setStatus(userId, id.parse(mediaId), status.parse(to)));

export const setPositionAction = async (mediaId: string, to: { season: number | null; episode: number }) =>
  run((userId) => commands.setPosition(userId, id.parse(mediaId), position.parse(to)));

export const setRatingAction = async (mediaId: string, value: number | null) =>
  run((userId) => commands.setRating(userId, id.parse(mediaId), rating.parse(value)));

export const addRewatchAction = async (mediaId: string) =>
  run((userId) => commands.addRewatch(userId, id.parse(mediaId)));

export const removeTitleAction = async (mediaId: string) =>
  run((userId) => commands.removeTitle(userId, id.parse(mediaId)));

export const addTitleAction = async (from: z.input<typeof ref>, as: string) =>
  run(async (userId) => commands.addTitle(userId, await fetchDetails(ref.parse(from)), status.parse(as)));

const day = z.iso.date().nullable();
const entryEdit = z.object({
  notes: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => v || null),
  startedOn: day,
  completedOn: day,
});

export const setPriorityAction = async (mediaId: string, priority: number) =>
  run((userId) => commands.setPriority(userId, id.parse(mediaId), z.number().int().min(0).max(2).parse(priority)));

export const setReviewAction = async (mediaId: string, text: string) =>
  run((userId) => commands.setReview(userId, id.parse(mediaId), z.string().max(REVIEW_LIMIT).parse(text)));

export const editEntryAction = async (mediaId: string, edit: z.input<typeof entryEdit>) =>
  run((userId) => commands.editEntry(userId, id.parse(mediaId), entryEdit.parse(edit)));

export const addManualTitleAction = async (input: ManualTitleInput, as: string) =>
  run((userId) => commands.addManualTitle(userId, toTitleDetails(manualTitleSchema.parse(input)), status.parse(as)));

export const editManualTitleAction = async (mediaId: string, input: ManualTitleInput) =>
  run((userId) => commands.editManualTitle(userId, id.parse(mediaId), toTitleDetails(manualTitleSchema.parse(input))));

export const loadSamplesAction = async () => run((userId) => loadSamples(userId));

export const clearSamplesAction = async () => run((userId) => clearSamples(userId));
