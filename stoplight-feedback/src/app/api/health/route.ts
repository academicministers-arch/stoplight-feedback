import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";

export const dynamic = "force-dynamic";
let cache: { at: number; ok: boolean } | null = null;

/** Render health check. Reveals nothing about the database or configuration. */
export async function GET() {
  if (!cache || Date.now() - cache.at > 20_000) {
    try { await db.run(sql`select 1`); cache = { at: Date.now(), ok: true }; } catch { cache = { at: Date.now(), ok: false }; }
  }
  return NextResponse.json({ status: cache.ok ? "ok" : "unavailable" }, { status: cache.ok ? 200 : 503 });
}
