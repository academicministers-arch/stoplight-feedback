import "server-only";
import { and, desc, eq, isNull, lte, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { announcements } from "@/lib/db/schema";

export type PublicAnnouncement = { id: string; title: string; description: string; publishedAt: Date };

/** Announcements that are switched on and whose publication time has arrived, newest first. */
export async function getPublishedAnnouncements(limit = 6): Promise<PublicAnnouncement[]> {
  const rows = await db.select().from(announcements)
    .where(and(eq(announcements.active, true), or(isNull(announcements.publishAt), lte(announcements.publishAt, new Date()))))
    .orderBy(desc(announcements.publishAt), desc(announcements.createdAt)).limit(limit);
  return rows.map((a) => ({ id: a.id, title: a.title, description: a.description, publishedAt: a.publishAt ?? a.createdAt }));
}
