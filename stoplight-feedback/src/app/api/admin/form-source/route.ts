import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { formSources } from "@/lib/db/schema";
import { getAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** The PDF an administrator uploaded for one form (?form=<id>), for admins only. */
export async function GET(req: Request) {
  if (!(await getAdmin())) return new Response("Forbidden", { status: 403 });
  const formId = new URL(req.url).searchParams.get("form") ?? "";
  const [row] = formId ? await db.select().from(formSources).where(eq(formSources.formId, formId)).limit(1) : [];
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${row.fileName.replace(/"/g, "")}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
