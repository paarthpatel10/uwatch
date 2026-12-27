import "server-only";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "@/config/env";
import * as schema from "./schema";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

const migrationsFolder = path.join(process.cwd(), "src/db/migrations");

function isRunning(pid: number) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

/** Two processes writing the same embedded database would corrupt it. */
function claim(dataDir: string) {
  const lock = `${dataDir}.lock`;
  try {
    const owner = Number(readFileSync(lock, "utf8"));
    if (owner && owner !== process.pid && isRunning(owner)) {
      throw new Error(
        `Another copy of the app (process ${owner}) is using the database at ${dataDir}. ` +
          `Stop it first, or set UWATCH_DATA_DIR to a different folder.`,
      );
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  writeFileSync(lock, String(process.pid));
  process.once("exit", () => rmSync(lock, { force: true }));
}

export async function openEmbedded(dataDir?: string): Promise<Database> {
  const [{ PGlite }, { drizzle }, { migrate }] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    import("drizzle-orm/pglite/migrator"),
  ]);
  if (dataDir) {
    mkdirSync(path.dirname(dataDir), { recursive: true });
    claim(dataDir);
  }
  const db = drizzle({ client: await PGlite.create(dataDir), schema });
  await migrate(db, { migrationsFolder });
  return db as unknown as Database;
}

/** Hosted migrations are a deliberate step (npm run db:migrate), not a side effect of a request. */
async function openHosted(url: string): Promise<Database> {
  const [{ default: postgres }, { drizzle }] = await Promise.all([import("postgres"), import("drizzle-orm/postgres-js")]);
  // Supabase transaction pooling does not support prepared statements.
  return drizzle({ client: postgres(url, { prepare: false, max: 5 }), schema }) as unknown as Database;
}

// Kept on globalThis so hot reloading reuses the open connection.
const store = globalThis as typeof globalThis & { __uwatchDb?: Promise<Database> };

export function getDb(): Promise<Database> {
  store.__uwatchDb ??= (env.databaseUrl ? openHosted(env.databaseUrl) : openEmbedded(env.dataDir)).catch((error) => {
    store.__uwatchDb = undefined;
    throw error;
  });
  return store.__uwatchDb;
}
