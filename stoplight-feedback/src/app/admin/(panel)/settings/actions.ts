"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers, settings } from "@/lib/db/schema";
import { assertAdmin, hashPassword, passwordProblem, startSession, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionResult } from "@/components/admin/ui";

export async function changePassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let me; try { me = await assertAdmin("viewer"); } catch (e) { return { error: (e as Error).message }; }
  if (!rateLimit(`pw:${me.id}`, 6, 15 * 60_000).ok) return { error: "Too many attempts. Please wait a few minutes." };
  const cur = String(fd.get("current") ?? ""), next = String(fd.get("next") ?? "");
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, me.id));
  if (!u || !(await verifyPassword(cur, u.passwordHash))) return { error: "Your current password is not correct." };
  const problem = passwordProblem(next); if (problem) return { error: problem };
  if (next !== String(fd.get("confirm") ?? "")) return { error: "The new passwords do not match." };
  const sessionVersion = u.sessionVersion + 1;
  await db.update(adminUsers).set({ passwordHash: await hashPassword(next), sessionVersion, updatedAt: new Date() }).where(eq(adminUsers.id, u.id));
  await startSession({ id: u.id, sessionVersion }); // keep this browser signed in, sign out every other session
  return { ok: "Password changed. Other devices have been signed out." };
}

export async function saveKnowledge(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const text = String(fd.get("knowledge") ?? "").trim();
  if (text.length > 8000) return { error: "Please keep it under 8000 characters." };
  if (!text) await db.delete(settings).where(eq(settings.key, "ai_knowledge"));
  else await db.insert(settings).values({ key: "ai_knowledge", value: text }).onConflictDoUpdate({ target: settings.key, set: { value: text, updatedAt: new Date() } });
  revalidatePath("/admin/settings");
  return { ok: text ? "Saved. The assistant uses this from now on." : "Reset to the built-in information." };
}
