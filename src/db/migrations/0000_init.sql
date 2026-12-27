CREATE TYPE "public"."activity_type" AS ENUM('added', 'started', 'progress', 'completed', 'rewatch_started', 'rewatched', 'paused', 'dropped');--> statement-breakpoint
CREATE TYPE "public"."format" AS ENUM('movie', 'series', 'special');--> statement-breakpoint
CREATE TYPE "public"."medium" AS ENUM('film', 'television', 'anime', 'manga');--> statement-breakpoint
CREATE TYPE "public"."release_status" AS ENUM('upcoming', 'ongoing', 'finished');--> statement-breakpoint
CREATE TYPE "public"."tracking_status" AS ENUM('planned', 'watching', 'completed', 'on_hold', 'dropped', 'rewatching');--> statement-breakpoint
CREATE TABLE "custom_list_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"list_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"position" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "custom_list_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "custom_lists" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "custom_lists" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"original_title" text,
	"overview" text,
	"poster_url" text,
	"backdrop_url" text,
	"accent" text,
	"release_date" date,
	"release_status" "release_status",
	"genres" text[] DEFAULT '{}'::text[] NOT NULL,
	"medium" "medium" NOT NULL,
	"format" "format" NOT NULL,
	"runtime_minutes" integer,
	"total_units" integer,
	"tmdb_id" integer,
	"anilist_id" integer,
	"tvmaze_id" integer,
	"imdb_id" text,
	"created_by" uuid,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "media" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "media_seasons" (
	"media_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"name" text,
	"episode_count" integer,
	CONSTRAINT "media_seasons_media_id_number_pk" PRIMARY KEY("media_id","number"),
	CONSTRAINT "season_number_positive" CHECK ("media_seasons"."number" > 0)
);
--> statement-breakpoint
ALTER TABLE "media_seasons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "user_library" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"status" "tracking_status" DEFAULT 'planned' NOT NULL,
	"rating" numeric(3, 1),
	"current_season" integer,
	"current_episode" integer DEFAULT 0 NOT NULL,
	"rewatch_count" integer DEFAULT 0 NOT NULL,
	"priority" smallint DEFAULT 0 NOT NULL,
	"notes" text,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"last_watched_at" timestamp with time zone,
	"is_sample" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "user_library_user_media_unique" UNIQUE("user_id","media_id"),
	CONSTRAINT "rating_range" CHECK ("user_library"."rating" is null or ("user_library"."rating" >= 0.5 and "user_library"."rating" <= 10)),
	CONSTRAINT "progress_not_negative" CHECK ("user_library"."current_episode" >= 0 and "user_library"."rewatch_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "user_library" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "watch_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"media_id" uuid NOT NULL,
	"activity_type" "activity_type" NOT NULL,
	"season_number" integer,
	"episode_number" integer,
	"units" integer DEFAULT 0 NOT NULL,
	"activity_date" timestamp with time zone DEFAULT now() NOT NULL,
	"notes" text
);
--> statement-breakpoint
ALTER TABLE "watch_history" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "custom_list_items" ADD CONSTRAINT "custom_list_items_list_id_custom_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."custom_lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_list_items" ADD CONSTRAINT "custom_list_items_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_lists" ADD CONSTRAINT "custom_lists_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media" ADD CONSTRAINT "media_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_seasons" ADD CONSTRAINT "media_seasons_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_library" ADD CONSTRAINT "user_library_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_library" ADD CONSTRAINT "user_library_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_history" ADD CONSTRAINT "watch_history_library_fk" FOREIGN KEY ("user_id","media_id") REFERENCES "public"."user_library"("user_id","media_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "custom_list_items_unique" ON "custom_list_items" USING btree ("list_id","media_id");--> statement-breakpoint
CREATE INDEX "custom_list_items_media_idx" ON "custom_list_items" USING btree ("media_id");--> statement-breakpoint
CREATE UNIQUE INDEX "custom_lists_user_name_unique" ON "custom_lists" USING btree ("user_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "media_tmdb_unique" ON "media" USING btree ("medium","tmdb_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_anilist_unique" ON "media" USING btree ("anilist_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_tvmaze_unique" ON "media" USING btree ("tvmaze_id");--> statement-breakpoint
CREATE UNIQUE INDEX "media_imdb_unique" ON "media" USING btree ("imdb_id");--> statement-breakpoint
CREATE INDEX "media_genres_idx" ON "media" USING gin ("genres");--> statement-breakpoint
CREATE INDEX "media_created_by_idx" ON "media" USING btree ("created_by");--> statement-breakpoint
CREATE INDEX "user_library_status_idx" ON "user_library" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "user_library_media_idx" ON "user_library" USING btree ("media_id");--> statement-breakpoint
CREATE INDEX "watch_history_user_date_idx" ON "watch_history" USING btree ("user_id","activity_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "watch_history_user_media_idx" ON "watch_history" USING btree ("user_id","media_id");