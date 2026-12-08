import { NextResponse } from "next/server";
import { eq, asc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { feedback, feedbackAnswers, feedbackTags, formQuestions, formVersions, forms } from "@/lib/db/schema";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { safeJson, makeRef, uid } from "@/lib/utils";
import { answerToText, computeOverall, contactKeys, deriveTags, isLowRated, sentimentOf, validateAnswers } from "@/lib/forms/logic";
import { validateContact } from "@/lib/forms/contact";
import { FORM_KIND } from "@/lib/forms/server";
import type { QConfig, QDef } from "@/lib/forms/types";

export const dynamic = "force-dynamic";
const bad = (error: string, status = 400, fields?: Record<string, string>) => NextResponse.json({ error, fields }, { status });

export async function POST(req: Request) {
  // Limit per internet address. A camp or school shares ONE public address on its wifi, so this must be higher than the
  // number of people filling the form. Change it on Render with FEEDBACK_LIMIT_PER_HOUR (default 400).
  const limit = Math.max(10, Number(process.env.FEEDBACK_LIMIT_PER_HOUR) || 400);
  const rl = rateLimit(`fb:${clientIp(req.headers)}`, limit, 60 * 60_000);
  if (!rl.ok) return bad("You have sent several responses already. Please try again later.", 429);
  if (Number(req.headers.get("content-length") ?? 0) > 50_000) return bad("Request too large.", 413);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return bad("Invalid request."); }
  if (typeof body.website === "string" && body.website) return NextResponse.json({ ok: true, ref: "STL-000000" }); // honeypot: pretend success
  const kind = FORM_KIND;

  // Find the form the visitor actually filled in, from the version they saw (published or since replaced), never a draft.
  const versionId = typeof body.versionId === "string" ? body.versionId : "";
  if (!versionId) return bad("This form has been updated. Please reload the page and try again.", 409);
  const [ver] = await db.select().from(formVersions).where(eq(formVersions.id, versionId)).limit(1);
  const [form] = ver ? await db.select().from(forms).where(eq(forms.id, ver.formId)).limit(1) : [];
  if (!ver || !form) return bad("This form is not available.", 404);
  if (ver.status === "draft") return bad("This form has been updated. Please reload the page and try again.", 409);
  if (form.archived) return bad("This feedback form is closed. Thank you for your interest.", 404);
  if (form.paused || !form.publishedVersionId) return bad("This feedback form is closed at the moment. Please try again later.", 404);

  const rows = await db.select().from(formQuestions).where(eq(formQuestions.versionId, ver.id)).orderBy(asc(formQuestions.position));
  const questions: QDef[] = rows.map((r) => ({ key: r.key, type: r.type, label: r.label, description: r.description, required: r.required, category: r.category, isOverall: r.isOverall, config: safeJson<QConfig>(r.config, {}) }));

  const answersIn = typeof body.answers === "object" && body.answers ? (body.answers as Record<string, unknown>) : {};
  const { errors, clean } = validateAnswers(questions, answersIn);
  // Name, e-mail and phone are ordinary questions in an uploaded form. Find them by their wording and copy them onto the
  // response record so they show in the admin list. All of them are optional, so feedback can be anonymous.
  const ck = contactKeys(questions);
  const ans = (k?: string) => (k && typeof clean[k] === "string" ? (clean[k] as string) : undefined);
  const contact = validateContact({ name: ans(ck.name), phone: ans(ck.phone), email: ans(ck.email), consent: body.consent === true });
  const allErrors = { ...errors, ...Object.fromEntries(Object.entries(contact.errors).map(([k, v]) => [ck[k as "name" | "email" | "phone"] ?? `__${k}`, v])) };
  if (!Object.keys(allErrors).length && Object.keys(clean).length === 0) allErrors.__form = "Please answer at least one question.";
  if (Object.keys(allErrors).length) return bad("Please check the highlighted answers.", 422, allErrors);

  const overall = computeOverall(questions, clean);
  const comments = questions.filter((q) => q.type === "long_text" && typeof clean[q.key] === "string").map((q) => clean[q.key] as string).join("\n\n");
  const searchable = questions.filter((q) => q.type === "long_text" || q.type === "short_text").map((q) => clean[q.key]).filter((v): v is string => typeof v === "string").join(" ");
  const tags = deriveTags(questions, clean, searchable);
  const id = uid();
  const ref = makeRef();

  await db.transaction(async (tx) => {
    await tx.insert(feedback).values({
      id, ref, kind, formId: form.id, formVersionId: ver.id, ...contact.clean, overallRating: overall, sentiment: sentimentOf(overall),
      comments: comments || null, resolution: isLowRated(overall) ? "open" : "none", consentAt: contact.clean.name || contact.clean.phone || contact.clean.email ? new Date() : null,
    });
    const answered = rows.filter((r) => clean[r.key] !== undefined);
    if (answered.length) await tx.insert(feedbackAnswers).values(answered.map((r) => {
      const v = clean[r.key];
      const cfg = safeJson<QConfig>(r.config, {});
      return { id: uid(), feedbackId: id, questionId: r.id, questionKey: r.key, position: r.position, type: r.type, label: r.label, description: r.description, required: r.required, category: r.category, isOverall: r.isOverall, config: r.config,
        valueText: typeof v === "string" ? v : Array.isArray(v) ? answerToText({ type: r.type, config: cfg }, v) : null,
        valueNumber: typeof v === "number" ? v : null, valueJson: JSON.stringify(v) };
    }));
    if (tags.length) await tx.insert(feedbackTags).values(tags.map((tag) => ({ feedbackId: id, tag })));
  });

  return NextResponse.json({ ok: true, ref });
}
