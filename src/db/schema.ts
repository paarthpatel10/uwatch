import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { ACTIVITY_TYPES, FORMATS, MEDIUMS, RELEASE_STATUSES, STATUSES } from "@/domain/media";

export const mediumEnum = pgEnum("medium", MEDIUMS);
export const formatEnum = pgEnum("format", FORMATS);
export const statusEnum = pgEnum("tracking_status", STATUSES);
export const releaseStatusEnum = pgEnum("release_status", RELEASE_STATUSES);
export const activityEnum = pgEnum("activity_type", ACTIVITY_TYPES);

/*
 * Every table has row-level security on and no policies. Supabase exposes the
 * public schema through a browser-reachable API; this closes it, while the
 * server (which connects as the table owner) is unaffected.
 */
const at = (name: string) => timestamp(name, { withTimezone: true });

/** `id` matches the Supabase Auth user id on a hosted install. */
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  createdAt: at("created_at").notNull().defaultNow(),
}).enableRLS();

/** Shared catalogue: one row per title, however many people or lists refer to it. */
export const media = pgTable(
  "media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    originalTitle: text("original_title"),
    overview: text("overview"),
    posterUrl: text("poster_url"),
    backdropUrl: text("backdrop_url"),
    /** Dominant poster colour as #rrggbb; tints the title's page. */
    accent: text("accent"),
    releaseDate: date("release_date"),
    releaseStatus: releaseStatusEnum("release_status"),
    genres: text("genres").array().notNull().default(sql`'{}'::text[]`),
    medium: mediumEnum("medium").notNull(),
    format: formatEnum("format").notNull(),
    runtimeMinutes: integer("runtime_minutes"),
    /** Episodes, or chapters for manga. Null while unknown. */
    totalUnits: integer("total_units"),
    tmdbId: integer("tmdb_id"),
    anilistId: integer("anilist_id"),
    /** MyAnimeList numbers anime and manga separately, so read it together with `medium`. */
    malId: integer("mal_id"),
    tvmazeId: integer("tvmaze_id"),
    imdbId: text("imdb_id"),
    /** Set for hand-entered titles, which only their creator can see and edit. */
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "cascade" }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // TMDB numbers films and shows separately, so its id is only unique per medium.
    uniqueIndex("media_tmdb_unique").on(t.medium, t.tmdbId),
    uniqueIndex("media_anilist_unique").on(t.anilistId),
    uniqueIndex("media_tvmaze_unique").on(t.tvmazeId),
    uniqueIndex("media_imdb_unique").on(t.imdbId),
    index("media_genres_idx").using("gin", t.genres),
    index("media_mal_idx").on(t.medium, t.malId),
    index("media_created_by_idx").on(t.createdBy),
  ],
).enableRLS();

export const mediaSeasons = pgTable(
  "media_seasons",
  {
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    name: text("name"),
    episodeCount: integer("episode_count"),
  },
  (t) => [primaryKey({ columns: [t.mediaId, t.number] }), check("season_number_positive", sql`${t.number} > 0`)],
).enableRLS();

export const userLibrary = pgTable(
  "user_library",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    status: statusEnum("status").notNull().default("planned"),
    rating: numeric("rating", { precision: 3, scale: 1, mode: "number" }),
    currentSeason: integer("current_season"),
    /** Episode within the season, or chapter for manga. */
    currentEpisode: integer("current_episode").notNull().default(0),
    rewatchCount: integer("rewatch_count").notNull().default(0),
    priority: smallint("priority").notNull().default(0),
    /** A private reminder. What someone thought of the title goes in `review`. */
    notes: text("notes"),
    review: text("review"),
    reviewedAt: at("reviewed_at"),
    startedAt: at("started_at"),
    completedAt: at("completed_at"),
    lastWatchedAt: at("last_watched_at"),
    isSample: boolean("is_sample").notNull().default(false),
    createdAt: at("created_at").notNull().defaultNow(),
    updatedAt: at("updated_at").notNull().defaultNow(),
  },
  (t) => [
    // A constraint, not an index: watch_history's foreign key needs it to exist first.
    unique("user_library_user_media_unique").on(t.userId, t.mediaId),
    index("user_library_status_idx").on(t.userId, t.status),
    index("user_library_media_idx").on(t.mediaId),
    check("rating_range", sql`${t.rating} is null or (${t.rating} >= 0.5 and ${t.rating} <= 10)`),
    check("progress_not_negative", sql`${t.currentEpisode} >= 0 and ${t.rewatchCount} >= 0`),
  ],
).enableRLS();

/** Append-mostly activity log. Statistics are sums over `units`. */
export const watchHistory = pgTable(
  "watch_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    mediaId: uuid("media_id").notNull(),
    activityType: activityEnum("activity_type").notNull(),
    seasonNumber: integer("season_number"),
    episodeNumber: integer("episode_number"),
    units: integer("units").notNull().default(0),
    activityDate: at("activity_date").notNull().defaultNow(),
    notes: text("notes"),
  },
  (t) => [
    // Removing a title from a library takes its history with it.
    foreignKey({
      name: "watch_history_library_fk",
      columns: [t.userId, t.mediaId],
      foreignColumns: [userLibrary.userId, userLibrary.mediaId],
    }).onDelete("cascade"),
    index("watch_history_user_date_idx").on(t.userId, t.activityDate.desc()),
    index("watch_history_user_media_idx").on(t.userId, t.mediaId),
  ],
).enableRLS();

export const customLists = pgTable(
  "custom_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: at("created_at").notNull().defaultNow(),
  },
  (t) => [uniqueIndex("custom_lists_user_name_unique").on(t.userId, t.name)],
).enableRLS();

export const customListItems = pgTable(
  "custom_list_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .notNull()
      .references(() => customLists.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => media.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
  },
  (t) => [
    uniqueIndex("custom_list_items_unique").on(t.listId, t.mediaId),
    index("custom_list_items_media_idx").on(t.mediaId),
  ],
).enableRLS();

export type MediaRow = typeof media.$inferSelect;
export type NewMedia = typeof media.$inferInsert;
export type LibraryRow = typeof userLibrary.$inferSelect;
export type HistoryRow = typeof watchHistory.$inferSelect;
