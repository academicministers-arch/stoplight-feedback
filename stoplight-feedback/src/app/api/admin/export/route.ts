import { desc, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { feedback, feedbackAnswers, forms } from "@/lib/db/schema";
import { getAdmin } from "@/lib/auth";
import { feedbackConditions, type ListParams } from "@/lib/feedback-query";
import { answerToText } from "@/lib/forms/logic";
import { fmtDate, safeJson } from "@/lib/utils";
import { csvCell } from "@/lib/csv";
import type { AnswerValue, QConfig } from "@/lib/forms/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const me = await getAdmin();
  if (!me || !me.canWrite) return new Response("Forbidden", { status: 403 });
  const u = new URL(req.url).searchParams;
  const p: ListParams = { q: u.get("q") ?? undefined, rating: u.get("rating") ?? undefined, from: u.get("from") ?? undefined, to: u.get("to") ?? undefined, topic: u.get("topic") ?? undefined, status: u.get("status") ?? undefined, form: u.get("form") ?? undefined };
  const rows = await db.select().from(feedback).where(feedbackConditions(p, me.canSeeContact)).orderBy(desc(feedback.createdAt)).limit(5000);
  const formRows = await db.select({ id: forms.id, title: forms.title, slug: forms.slug }).from(forms);
  const formBy = new Map(formRows.map((x) => [x.id, x]));
  const answers = rows.length ? await db.select().from(feedbackAnswers).where(inArray(feedbackAnswers.feedbackId, rows.map((r) => r.id))) : [];
  const byId = new Map<string, typeof answers>();
  for (const a of answers) byId.set(a.feedbackId, [...(byId.get(a.feedbackId) ?? []), a]);

  const head = ["Reference", "Form", "Submitted", "Name", ...(me.canSeeContact ? ["Phone", "Email"] : []), "Overall rating", "Sentiment", "Review status", "Resolution", "Answers"];
  const lines = [head.map(csvCell).join(",")];
  for (const r of rows) {
    const ans = (byId.get(r.id) ?? []).sort((a, b) => a.position - b.position).map((a) => `${a.label}: ${answerToText({ type: a.type, config: safeJson<QConfig>(a.config, {}) }, safeJson<AnswerValue | undefined>(a.valueJson, undefined))}`).join("\n");
    lines.push([r.ref, (r.formId && formBy.get(r.formId)?.title) || "", fmtDate(r.createdAt), r.name ?? "Anonymous", ...(me.canSeeContact ? [r.phone, r.email] : []), r.overallRating, r.sentiment, r.reviewStatus, r.resolution, ans].map(csvCell).join(","));
  }
  return new Response("﻿" + lines.join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="stoplight-feedback-${(p.form && formBy.get(p.form)?.slug) || "all-forms"}-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "no-store" } });
}
