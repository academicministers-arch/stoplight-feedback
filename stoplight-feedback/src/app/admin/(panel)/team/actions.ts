"use server";
import { revalidatePath } from "next/cache";
import { and, count, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers, type Role } from "@/lib/db/schema";
import { assertAdmin, hashPassword, passwordProblem } from "@/lib/auth";
import { uid } from "@/lib/utils";
import type { ActionResult } from "@/components/admin/ui";

const ROLES: Role[] = ["owner", "admin", "viewer"];
const owner = async () => { try { return { me: await assertAdmin("owner") }; } catch (e) { return { error: (e as Error).message }; } };
const activeOwners = async () => (await db.select({ n: count() }).from(adminUsers).where(and(eq(adminUsers.role, "owner"), eq(adminUsers.active, true))))[0].n;

export async function createUser(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await owner(); if (!g.me) return { error: g.error };
  const name = String(fd.get("name") ?? "").trim().slice(0, 100), email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const role = String(fd.get("role")) as Role, password = String(fd.get("password") ?? "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter a name and a valid email address." };
  if (!ROLES.includes(role)) return { error: "Choose a role." };
  const problem = passwordProblem(password); if (problem) return { error: problem };
  if ((await db.select().from(adminUsers).where(eq(adminUsers.email, email))).length) return { error: "Someone with that email already exists." };
  await db.insert(adminUsers).values({ id: uid(), name, email, role, passwordHash: await hashPassword(password) });
  revalidatePath("/admin/team");
  return { ok: `Account created for ${email}. Share the temporary password securely and ask them to change it in Settings.` };
}

export async function changeRole(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await owner(); if (!g.me) return { error: g.error };
  const id = String(fd.get("id")), role = String(fd.get("role")) as Role;
  if (!ROLES.includes(role)) return { error: "Invalid role." };
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, id));
  if (!u) return { error: "User not found." };
  if (u.id === g.me.id) return { error: "You cannot change your own role." };
  if (u.role === "owner" && role !== "owner" && (await activeOwners()) <= 1) return { error: "There must always be at least one owner." };
  await db.update(adminUsers).set({ role, sessionVersion: u.sessionVersion + 1, updatedAt: new Date() }).where(eq(adminUsers.id, id));
  revalidatePath("/admin/team");
  return { ok: "Role updated." };
}

export async function setUserActive(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await owner(); if (!g.me) return { error: g.error };
  const id = String(fd.get("id")), active = fd.get("active") === "1";
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, id));
  if (!u) return { error: "User not found." };
  if (u.id === g.me.id) return { error: "You cannot deactivate your own account." };
  if (!active && u.role === "owner" && (await activeOwners()) <= 1) return { error: "There must always be at least one active owner." };
  await db.update(adminUsers).set({ active, sessionVersion: u.sessionVersion + 1, failedAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(adminUsers.id, id));
  revalidatePath("/admin/team");
  return undefined;
}

export async function resetUserPassword(_: ActionResult, fd: FormData): Promise<ActionResult> {
  const g = await owner(); if (!g.me) return { error: g.error };
  const id = String(fd.get("id")), password = String(fd.get("password") ?? "");
  const problem = passwordProblem(password); if (problem) return { error: problem };
  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, id));
  if (!u) return { error: "User not found." };
  await db.update(adminUsers).set({ passwordHash: await hashPassword(password), sessionVersion: u.sessionVersion + 1, failedAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(adminUsers.id, id));
  revalidatePath("/admin/team");
  return { ok: "Password reset. They have been signed out everywhere." };
}
