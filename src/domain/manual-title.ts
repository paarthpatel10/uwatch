import { z } from "zod";
import type { TitleDetails } from "@/services/metadata/types";
import { FORMATS, FORMATS_BY_MEDIUM, MEDIUMS } from "./media";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max.toLocaleString("en")} characters`)
    .transform((value) => value || null);

const optionalNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= min && Number(v) <= max), message)
    .transform((v) => (v === "" ? null : Number(v)));

/** Field values exactly as typed. The form and the server both validate with this. */
export const manualTitleSchema = z
  .object({
    medium: z.enum(MEDIUMS),
    format: z.enum(FORMATS),
    title: z.string().trim().min(1, "Give it a title").max(200, "Keep the title under 200 characters"),
    originalTitle: optionalText(200),
    year: optionalNumber(1870, 2100, "Enter a year like 2019"),
    runtime: optionalNumber(1, 2000, "Enter minutes as a whole number"),
    /** Episodes or chapters. For TV, one number per season: "10, 10, 8". */
    units: z
      .string()
      .trim()
      .refine((v) => v === "" || v.split(",").every((n) => /^\s*[1-9]\d{0,4}\s*$/.test(n)), "Use whole numbers, like 12 or 10, 10, 8")
      .refine((v) => v.split(",").length <= 100, "That's more than 100 seasons")
      .transform((v) => (v === "" ? [] : v.split(",").map(Number))),
    ongoing: z.boolean(),
    genres: z
      .string()
      .max(300, "That's a lot of genres. Keep a few")
      .transform((v) => [...new Set(v.split(",").map((g) => g.trim()).filter(Boolean).map((g) => g[0]!.toUpperCase() + g.slice(1)))]),
    posterUrl: z
      .string()
      .trim()
      .max(2000, "That link is too long")
      .refine((v) => v === "" || (URL.canParse(v) && new URL(v).protocol === "https:"), "Use an image link that starts with https://")
      .transform((v) => v || null),
    overview: optionalText(5000),
  })
  .refine((v) => FORMATS_BY_MEDIUM[v.medium].includes(v.format), { path: ["format"], message: "Pick a format" })
  .refine((v) => v.medium === "television" || v.units.length <= 1, { path: ["units"], message: "Enter one number" });

export type ManualTitleInput = z.input<typeof manualTitleSchema>;
export type ManualTitle = z.output<typeof manualTitleSchema>;

/** A steady colour per title, so hand-added posters don't all look alike. */
export function accentFor(title: string): string {
  let hash = 7;
  for (const char of title.toLowerCase()) hash = (hash * 31 + char.codePointAt(0)!) % 100_003;
  const hue = hash % 360;
  const channel = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round(255 * (0.55 - 0.3 * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export function toTitleDetails(input: ManualTitle): TitleDetails {
  const film = input.format === "movie";
  const seasons = input.medium === "television" && !film ? input.units : [];
  return {
    title: input.title,
    originalTitle: input.originalTitle,
    overview: input.overview,
    posterUrl: input.posterUrl,
    backdropUrl: null,
    accent: accentFor(input.title),
    releaseDate: input.year ? `${input.year}-01-01` : null,
    releaseStatus: input.ongoing && !film ? "ongoing" : "finished",
    genres: input.genres,
    medium: input.medium,
    format: input.format,
    runtimeMinutes: input.medium === "manga" ? null : input.runtime,
    totalUnits: film ? null : input.units.reduce((sum, n) => sum + n, 0) || null,
    tmdbId: null,
    anilistId: null,
    malId: null,
    tvmazeId: null,
    imdbId: null,
    seasons: seasons.map((episodeCount, index) => ({ number: index + 1, name: null, episodeCount })),
  };
}
