ALTER TABLE "media" ADD COLUMN "mal_id" integer;--> statement-breakpoint
CREATE INDEX "media_mal_idx" ON "media" USING btree ("medium","mal_id");