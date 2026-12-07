import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/client";

const TABLES = ["feedback", "feedback_answers", "feedback_tags", "admin_notes", "support_conversations", "ai_summaries", "announcements", "admin_users", "form_versions", "form_questions", "form_sources"] as const;

/** Storage figures from SQLite itself. Monthly row reads/writes are only visible in the Turso dashboard. */
export async function getDbUsage() {
  const limitMb = Number(process.env.TURSO_STORAGE_LIMIT_MB) || 5120;
  let sizeMb: number | null = null;
  try {
    const [r] = await db.all<{ pages: number; size: number }>(sql`select (select page_count from pragma_page_count) pages, (select page_size from pragma_page_size) size`);
    if (r) sizeMb = (Number(r.pages) * Number(r.size)) / 1_048_576;
  } catch { sizeMb = null; }
  const rows: { table: string; n: number }[] = [];
  for (const t of TABLES) {
    const [r] = await db.all<{ n: number }>(sql.raw(`select count(*) n from ${t}`));
    rows.push({ table: t, n: Number(r?.n ?? 0) });
  }
  const pct = sizeMb === null ? null : (sizeMb / limitMb) * 100;
  return { sizeMb, limitMb, pct, level: pct === null ? "unknown" : pct >= 95 ? "critical" : pct >= 80 ? "warning" : "ok", rows };
}
