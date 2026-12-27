import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { env } from "@/config/env";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";

export interface SessionUser {
  id: string;
  email: string;
}

/** On your own machine there is one person, so there is nothing to sign in to. */
const LOCAL_OWNER: SessionUser = { id: "00000000-0000-4000-8000-000000000001", email: "owner@localhost" };

export const requireUser = cache(async (): Promise<SessionUser> => {
  // Wait for a real request: build workers prerender in parallel and must never open the database.
  await connection();
  // Fail closed: a shared database must never be served without sign-in by accident.
  if (env.databaseUrl && !env.allowSingleUser) {
    throw new Error("DATABASE_URL is set but sign-in isn't. Set UWATCH_SINGLE_USER=true only if this install is private.");
  }
  const db = await getDb();
  await db.insert(users).values(LOCAL_OWNER).onConflictDoNothing();
  return LOCAL_OWNER;
});
