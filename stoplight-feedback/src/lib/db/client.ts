import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

type G = typeof globalThis & { __rfw?: { client: Client; db: LibSQLDatabase<typeof schema> } };
const g = globalThis as G;

function init() {
  const url = process.env.TURSO_DATABASE_URL;
  if (!url) throw new Error("TURSO_DATABASE_URL is not set");
  const isLocal = url.startsWith("file:") || url === ":memory:";
  // Production data must live in Turso Cloud, never in a file on the web server's disk.
  if (isLocal && process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_DB !== "true") {
    throw new Error("A local SQLite file cannot be used in production. Set TURSO_DATABASE_URL to your Turso Cloud URL.");
  }
  const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  return { client, db: drizzle(client, { schema }) };
}

function get() {
  if (!g.__rfw) g.__rfw = init();
  return g.__rfw;
}

/** Lazy proxy so that importing this module never connects at build time. */
export const db = new Proxy({} as LibSQLDatabase<typeof schema>, {
  get: (_t, prop) => Reflect.get(get().db, prop),
});
export const rawClient = () => get().client;
export { schema };
