import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { feedback, feedbackAnswers } from "@/lib/db/schema";
import { getAdmin } from "@/lib/auth";
import { answerToText } from "@/lib/forms/logic";
import type { AnswerValue, QConfig } from "@/lib/forms/types";
import { fmtDate, safeJson } from "@/lib/utils";
import { buildFeedbackPdf, type PdfAnswer } from "@/lib/feedback-pdf";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Download one response as a PDF. Signed-in administrators only. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getAdmin();
  if (!me) return new Response("Forbidden", { status: 403 });
  const { id } = await params;
  const [f] = await db.select().from(feedback).where(eq(feedback.id, id)).limit(1);
  if (!f) return new Response("Not found", { status: 404 });
  const rows = await db.select().from(feedbackAnswers).where(eq(feedbackAnswers.feedbackId, id)).orderBy(asc(feedbackAnswers.position));

  let section: string | undefined;
  const answers: PdfAnswer[] = rows.map((a) => {
    const cfg = safeJson<QConfig>(a.config, {});
    if (cfg.section) section = cfg.section;
    const v = safeJson<AnswerValue | undefined>(a.valueJson, undefined);
    return { label: a.label, text: answerToText({ type: a.type, config: cfg }, v), section };
  });

  const bytes = await buildFeedbackPdf({
    ref: f.ref,
    submitted: fmtDate(f.createdAt),
    name: f.name ?? "Anonymous",
    phone: f.phone,
    email: f.email,
    showContact: me.canSeeContact,
    status: f.reviewStatus === "reviewed" ? "Reviewed" : "Unreviewed",
    reviewedLine: f.reviewStatus === "reviewed" ? `${fmtDate(f.reviewedAt)}${f.reviewedBy ? ` by ${f.reviewedBy}` : ""}` : null,
    followUp: f.resolution === "open" ? "Open" : f.resolution === "resolved" ? "Resolved" : null,
    answers,
  });

  const safeRef = f.ref.replace(/[^A-Za-z0-9-]/g, "");
  return new Response(Buffer.from(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="Stoplight-feedback-${safeRef}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
