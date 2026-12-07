import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { formSources } from "@/lib/db/schema";
import { getLiveForm } from "@/lib/forms/server";

export const dynamic = "force-dynamic";

/** The original PDF, only while the form is live and the admin chose to offer it. */
export async function GET() {
  const live = await getLiveForm();
  if (!live?.source) return new Response("Not found", { status: 404 });
  const [row] = await db.select().from(formSources).where(eq(formSources.formId, live.form.id)).limit(1);
  if (!row) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(row.data, "base64"), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${row.fileName.replace(/"/g, "")}"`, "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" } });
}
