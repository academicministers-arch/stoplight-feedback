import { redirect } from "next/navigation";
import { count } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers } from "@/lib/db/schema";
import { getAdmin } from "@/lib/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  const [{ n }] = await db.select({ n: count() }).from(adminUsers);
  if (n === 0) redirect("/admin/setup");
  return (
    <>
      <h1 className="text-2xl">Admin sign in</h1>
      <p className="mt-1 text-sm text-ink-soft">Sign in to manage feedback, the feedback form and announcements.</p>
      <LoginForm />
    </>
  );
}
