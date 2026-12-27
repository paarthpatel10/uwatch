import "server-only";
import { homedir } from "node:os";
import path from "node:path";

const read = (name: string) => process.env[name]?.trim() || undefined;

/** Server-side settings. Read lazily so a build never needs credentials. */
export const env = {
  get databaseUrl() {
    return read("DATABASE_URL");
  },
  /**
   * The embedded database lives outside the project by default: this folder may
   * be inside OneDrive or Dropbox, and syncing live database files corrupts them.
   */
  get dataDir() {
    return read("UWATCH_DATA_DIR") ?? path.join(homedir(), ".uwatch", "db");
  },
  get tmdbToken() {
    return read("TMDB_API_TOKEN");
  },
  get timeZone() {
    return read("UWATCH_TIMEZONE") ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  },
  get supabase() {
    const url = read("NEXT_PUBLIC_SUPABASE_URL");
    const key = read("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    return url && key ? { url, key } : null;
  },
  get allowSingleUser() {
    return read("UWATCH_SINGLE_USER") === "true";
  },
};
