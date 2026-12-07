"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { announcements } from "@/lib/db/schema";
import { assertAdmin } from "@/lib/auth";
import { uid } from "@/lib/utils";
import type { ActionResult } from "@/components/admin/ui";

const done = () => { revalidatePath("/"); revalidatePath("/feedback"); revalidatePath("/admin/announcements"); };
const guard = async () => { try { await assertAdmin("admin"); return null; } catch (e) { return { error: (e as Error).message } as ActionResult; } };
/** The date field is in business-local time; store as UTC. */
const parseWhen = (v: string) => { if (!v) return null; const t = Date.parse(`${v}:00Z`); return Number.isNaN(t) ? undefined : new Date(t - (Number(process.env.BUSINESS_UTC_OFFSET_HOURS ?? 3) || 0) * 3600_000); };

export async function saveAnnouncement(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (g) return g;
  const id = String(fd.get("id") ?? "");
  const title = String(fd.get("title") ?? "").trim().slice(0, 120), description = String(fd.get("description") ?? "").trim().slice(0, 1000);
  if (!title || !description) return { error: "A title and description are required." };
  const publishAt = parseWhen(String(fd.get("publishAt") ?? ""));
  if (publishAt === undefined) return { error: "That publication date is not valid." };
  const active = fd.get("active") === "on";
  const existing = id ? (await db.select().from(announcements).where(eq(announcements.id, id)))[0] : undefined;
  if (id && !existing) return { error: "Announcement not found." };

  const values = { title, description, active, publishAt, updatedAt: new Date() };
  if (existing) await db.update(announcements).set(values).where(eq(announcements.id, id));
  else await db.insert(announcements).values({ id: uid(), ...values });
  done();
  return { ok: existing ? "Announcement saved." : "Announcement created." };
}

export async function setAnnouncementActive(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (g) return g;
  await db.update(announcements).set({ active: fd.get("active") === "1", updatedAt: new Date() }).where(eq(announcements.id, String(fd.get("id"))));
  done();
  return undefined;
}

export async function deleteAnnouncement(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (g) return g;
  const [a] = await db.select().from(announcements).where(eq(announcements.id, String(fd.get("id"))));
  if (!a) return undefined;
  await db.delete(announcements).where(eq(announcements.id, a.id));
  done();
  return undefined;
}
