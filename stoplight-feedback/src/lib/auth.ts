import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers, type Role } from "@/lib/db/schema";

export const COOKIE = "slt_admin";
const MAX_AGE = 60 * 60 * 8; // 8 hours
const ROLE_RANK: Record<Role, number> = { viewer: 1, admin: 2, owner: 3 };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters.");
  return new TextEncoder().encode(s);
}

export const MIN_PASSWORD = 12;
export function passwordProblem(pw: string): string | null {
  if (pw.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters.`;
  if (!/[a-zA-Z]/.test(pw) || !/[0-9]/.test(pw)) return "Include both letters and numbers.";
  if (/^(password|12345678|qwerty|admin)/i.test(pw)) return "That password is too easy to guess.";
  return null;
}
export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);
// Used to keep response time similar when the email does not exist.
let dummy: string | null = null;
export const dummyHash = async () => (dummy ??= await bcrypt.hash("not-a-real-password", 12));

export async function startSession(user: { id: string; sessionVersion: number }) {
  const token = await new SignJWT({ sv: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(secret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: MAX_AGE });
}
export async function endSession() { (await cookies()).delete(COOKIE); }

/** The signed-in administrator, re-checked against the database on every request. */
export const getAdmin = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (!payload.sub) return null;
    const [u] = await db.select().from(adminUsers).where(and(eq(adminUsers.id, payload.sub), eq(adminUsers.active, true))).limit(1);
    if (!u || u.sessionVersion !== payload.sv) return null;
    return { id: u.id, email: u.email, name: u.name, role: u.role, canSeeContact: u.role !== "viewer", canWrite: u.role !== "viewer", isOwner: u.role === "owner" };
  } catch { return null; }
});
export type Admin = NonNullable<Awaited<ReturnType<typeof getAdmin>>>;

/** Use at the top of every admin page. */
export async function requireAdmin(min: Role = "viewer"): Promise<Admin> {
  const a = await getAdmin();
  if (!a) redirect("/admin/login");
  if (ROLE_RANK[a.role] < ROLE_RANK[min]) redirect("/admin?denied=1");
  return a;
}
/** Use at the top of every admin server action / route: throws instead of redirecting. */
export async function assertAdmin(min: Role = "admin"): Promise<Admin> {
  const a = await getAdmin();
  if (!a || ROLE_RANK[a.role] < ROLE_RANK[min]) throw new Error("You do not have permission to do that.");
  await assertSameOrigin();
  return a;
}

/** Defence in depth on top of Next's own server-action origin check. */
export async function assertSameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin) return;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  let allowed = [host];
  try { if (process.env.AUTH_URL) allowed.push(new URL(process.env.AUTH_URL).host); } catch {}
  if (!allowed.includes(new URL(origin).host)) throw new Error("Request origin not allowed.");
}
