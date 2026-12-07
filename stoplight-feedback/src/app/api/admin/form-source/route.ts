import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { formSources, forms } from "@/lib/db/schema";
import { getAdmin } from "@/lib/auth";
import { FORM_KIND } from "@/lib/forms/server";

export const dynamic = "force-dynamic";

/** The PDF an administrator uploaded, for admins only. */
export async function GET() {
  if (!(await getAdmin())) return new Response("Forbidden", { status: 403 });
  const [form] = await db.select().from(forms).where(eq(forms.kind, FORM_KIND)).limit(1);
  const [row] = form ? await db.select().from(formSources).where(eq(formSources.formId, form.id)).limit(1) : [];
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${row.fileName.replace(/"/g, "")}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}
