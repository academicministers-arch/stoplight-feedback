import { notFound } from "next/navigation";
import { count } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers } from "@/lib/db/schema";
import { SetupForm } from "./SetupForm";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const [{ n }] = await db.select({ n: count() }).from(adminUsers);
  if (n > 0) notFound(); // the setup page disappears once an administrator exists
  const enabled = (process.env.ADMIN_SETUP_TOKEN?.length ?? 0) >= 16;
  return (
    <>
      <h1 className="text-2xl">Create the first administrator</h1>
      {enabled ? (
        <>
          <p className="mt-1 text-sm text-ink-soft">This one-time page creates the owner account. You need the setup token that was added to the server environment.</p>
          <SetupForm />
        </>
      ) : (
        <p className="mt-3 text-sm text-ink-soft">Setup is switched off. Add an <code className="rounded bg-sand-100 px-1">ADMIN_SETUP_TOKEN</code> environment variable (at least 16 random characters) and restart the service, or run <code className="rounded bg-sand-100 px-1">npm run admin:create</code> from a terminal.</p>
      )}
    </>
  );
}
