"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminNotes, feedback } from "@/lib/db/schema";
import { assertAdmin } from "@/lib/auth";
import { aiConfigured, AiUnavailable } from "@/lib/ai";
import { summarizeOne } from "@/lib/summaries";
import { rateLimit } from "@/lib/rate-limit";
import { uid } from "@/lib/utils";
import type { ActionResult } from "@/components/admin/ui";

const guard = async () => { try { return { me: await assertAdmin("admin") }; } catch (e) { return { error: (e as Error).message }; } };
const idOf = (fd: FormData) => String(fd.get("id") ?? "");

export async function setReviewed(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (!g.me) return { error: g.error };
  const reviewed = fd.get("reviewed") === "1";
  await db.update(feedback).set(reviewed ? { reviewStatus: "reviewed", reviewedAt: new Date(), reviewedBy: g.me.name } : { reviewStatus: "unreviewed", reviewedAt: null, reviewedBy: null }).where(eq(feedback.id, idOf(fd)));
  revalidatePath("/admin", "layout");
  return { ok: reviewed ? "Marked as reviewed." : "Marked as unreviewed." };
}

export async function setResolution(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (!g.me) return { error: g.error };
  const v = String(fd.get("resolution"));
  if (v !== "none" && v !== "open" && v !== "resolved") return { error: "Invalid status." };
  await db.update(feedback).set(v === "resolved" ? { resolution: v, resolvedAt: new Date(), resolvedBy: g.me.name, reviewStatus: "reviewed", reviewedAt: new Date(), reviewedBy: g.me.name } : { resolution: v, resolvedAt: null, resolvedBy: null }).where(eq(feedback.id, idOf(fd)));
  revalidatePath("/admin", "layout");
  return { ok: v === "resolved" ? "Marked as resolved." : v === "open" ? "Flagged for follow-up." : "Follow-up cleared." };
}

export async function addNote(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (!g.me) return { error: g.error };
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return { error: "Write a note first." };
  if (body.length > 2000) return { error: "Notes can be up to 2000 characters." };
  await db.insert(adminNotes).values({ id: uid(), feedbackId: idOf(fd), authorId: g.me.id, authorName: g.me.name, body });
  revalidatePath(`/admin/feedback/${idOf(fd)}`);
  return { ok: "Note added." };
}

export async function summarizeFeedbackAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (!g.me) return { error: g.error };
  if (!aiConfigured()) return { error: "AI is not configured. Add GROQ_API_KEY to the server environment." };
  if (!rateLimit(`sum:${g.me.id}`, 30, 60 * 60_000).ok) return { error: "Please wait a little before generating more summaries." };
  try { await summarizeOne(idOf(fd), g.me.id); } catch (e) { return { error: e instanceof AiUnavailable ? "The AI service is not responding right now. Please try again shortly." : (e as Error).message }; }
  revalidatePath(`/admin/feedback/${idOf(fd)}`);
  return { ok: "Summary created." };
}

export async function deleteFeedback(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await guard(); if (!g.me) return { error: g.error };
  await db.delete(feedback).where(eq(feedback.id, idOf(fd)));
  revalidatePath("/admin", "layout");
  redirect("/admin/feedback");
}
