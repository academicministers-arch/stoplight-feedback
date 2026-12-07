"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers } from "@/lib/db/schema";
import { dummyHash, hashPassword, passwordProblem, startSession, verifyPassword, assertSameOrigin } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { uid } from "@/lib/utils";
import { timingSafeEqual } from "node:crypto";

export type FormState = { error?: string } | undefined;
const GENERIC = "Incorrect email or password.";
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  await assertSameOrigin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  const ip = clientIp(await headers());
  if (!rateLimit(`login-ip:${ip}`, 15, 15 * 60_000).ok || !rateLimit(`login-em:${email}`, 8, 15 * 60_000).ok) return { error: "Too many attempts. Please wait 15 minutes and try again." };
  if (!email || !password) return { error: GENERIC };

  const [u] = await db.select().from(adminUsers).where(eq(adminUsers.email, email)).limit(1);
  const locked = !!u?.lockedUntil && u.lockedUntil.getTime() > Date.now();
  const valid = await verifyPassword(password, u?.passwordHash ?? (await dummyHash()));
  if (!u || !u.active || locked || !valid) {
    if (u && u.active && !locked) {
      const fails = u.failedAttempts + 1;
      await db.update(adminUsers).set({ failedAttempts: fails >= LOCK_AFTER ? 0 : fails, lockedUntil: fails >= LOCK_AFTER ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null }).where(eq(adminUsers.id, u.id));
    }
    return { error: locked ? `This account is temporarily locked. Try again in ${LOCK_MINUTES} minutes.` : GENERIC };
  }
  await db.update(adminUsers).set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(adminUsers.id, u.id));
  await startSession(u);
  redirect("/admin");
}

/** Creates the first owner. Only possible while no administrator exists AND the correct one-time setup token is supplied. */
export async function createFirstOwner(_: FormState, fd: FormData): Promise<FormState> {
  await assertSameOrigin();
  const expected = process.env.ADMIN_SETUP_TOKEN;
  if (!expected || expected.length < 16) return { error: "Setup is not enabled on this server." };
  if (!rateLimit(`setup:${clientIp(await headers())}`, 8, 15 * 60_000).ok) return { error: "Too many attempts. Please wait and try again." };
  const [{ n }] = await db.select({ n: count() }).from(adminUsers);
  if (n > 0) return { error: "An administrator already exists." };

  const token = String(fd.get("token") ?? "");
  const a = Buffer.from(token), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { error: "The setup token is not correct." };
  const name = String(fd.get("name") ?? "").trim().slice(0, 100);
  const email = String(fd.get("email") ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(fd.get("password") ?? "");
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { error: "Enter your name and a valid email address." };
  const problem = passwordProblem(password);
  if (problem) return { error: problem };
  if (password !== String(fd.get("confirm") ?? "")) return { error: "The passwords do not match." };

  const id = uid();
  await db.insert(adminUsers).values({ id, email, name, passwordHash: await hashPassword(password), role: "owner" });
  await startSession({ id, sessionVersion: 0 });
  redirect("/admin");
}
