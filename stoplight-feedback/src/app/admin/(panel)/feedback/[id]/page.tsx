import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, desc, eq } from "drizzle-orm";
import { ArrowLeft, Download, Sparkles, Star } from "lucide-react";
import { db } from "@/lib/db/client";
import { adminNotes, aiSummaries, feedback, feedbackAnswers, feedbackTags, formVersions, forms } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { answerToText } from "@/lib/forms/logic";
import { isRating, type AnswerValue, type QConfig } from "@/lib/forms/types";
import { fmtDate, safeJson } from "@/lib/utils";
import { aiConfigured } from "@/lib/ai";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { addNote, deleteFeedback, setResolution, setReviewed, summarizeFeedbackAction } from "../actions";

export const metadata = { title: "Feedback response" };

export default async function FeedbackDetail({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const { id } = await params;
  const [f] = await db.select().from(feedback).where(eq(feedback.id, id)).limit(1);
  if (!f) notFound();
  const [answers, notes, tags, summaries, ver] = await Promise.all([
    db.select().from(feedbackAnswers).where(eq(feedbackAnswers.feedbackId, id)).orderBy(asc(feedbackAnswers.position)),
    db.select().from(adminNotes).where(eq(adminNotes.feedbackId, id)).orderBy(desc(adminNotes.createdAt)),
    db.select().from(feedbackTags).where(eq(feedbackTags.feedbackId, id)),
    db.select().from(aiSummaries).where(eq(aiSummaries.feedbackId, id)).orderBy(desc(aiSummaries.createdAt)).limit(1),
    f.formVersionId ? db.select().from(formVersions).where(eq(formVersions.id, f.formVersionId)).limit(1) : Promise.resolve([]),
  ]);
  const [formRow] = f.formId ? await db.select({ title: forms.title }).from(forms).where(eq(forms.id, f.formId)).limit(1) : [];
  const summary = summaries[0];
  const hidden = { id };

  return (
    <div className="space-y-5">
      <Link href="/admin/feedback" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" /> All feedback responses</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl">Feedback <span className="font-mono text-xl text-forest-700">{f.ref}</span></h1>
        {f.formId && <Link href={`/admin?form=${f.formId}`} className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-800 ring-1 ring-forest-200 hover:bg-forest-100">{formRow?.title ?? "Form"}</Link>}
        {f.reviewStatus === "unreviewed" ? <span className="rounded-full bg-clay-50 px-2.5 py-1 text-xs font-medium text-clay-800">Unreviewed</span> : <span className="rounded-full bg-sand-100 px-2.5 py-1 text-xs font-medium">Reviewed{f.reviewedBy ? ` by ${f.reviewedBy}` : ""}</span>}
        {f.resolution === "open" && <span className="rounded-full bg-clay-50 px-2.5 py-1 text-xs font-medium text-clay-800">Follow-up open</span>}
        {f.resolution === "resolved" && <span className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-medium text-forest-800">Resolved</span>}
        <a href={`/api/admin/feedback/${id}/pdf`} className="btn-outline btn-sm ml-auto"><Download className="h-3.5 w-3.5" aria-hidden /> Download PDF</a>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-5">
          <section className="card p-5" aria-label="Respondent">
            <h2 className="font-sans text-sm font-semibold">Respondent</h2>
            <dl className="mt-3 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <Item k="Name" v={f.name ?? "Anonymous"} />
              <Item k="Submitted" v={fmtDate(f.createdAt)} />
              <Item k="Overall rating" v={f.overallRating !== null ? `${f.overallRating.toFixed(1)} / 5 (${f.sentiment})` : "—"} />
              {me.canSeeContact ? <><Item k="Phone" v={f.phone ?? "—"} /><Item k="Email" v={f.email ?? "—"} /></> : <Item k="Contact details" v="Hidden for your role" />}
              <Item k="Form version" v={ver[0] ? `Version ${ver[0].versionNumber}` : "—"} />
            </dl>
            {tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Topics">{tags.map((t) => <Link key={t.tag} href={`/admin/feedback?topic=${encodeURIComponent(t.tag)}`} className="rounded-full bg-forest-50 px-2.5 py-1 text-xs font-medium text-forest-800 hover:bg-forest-100">{t.tag}</Link>)}</div>}
          </section>

          <section className="card" aria-label="Original answers">
            <div className="border-b border-sand-200 px-5 py-3"><h2 className="font-sans text-sm font-semibold">Original questions and answers</h2><p className="text-xs text-ink-mute">Shown exactly as the person saw and answered them.</p></div>
            <ol className="divide-y divide-sand-200">
              {answers.map((a) => {
                const cfg = safeJson<QConfig>(a.config, {});
                const v = safeJson<AnswerValue | undefined>(a.valueJson, undefined);
                return (
                  <li key={a.id} className="px-5 py-4">
                    <p className="text-sm font-medium">{a.label}{a.category && <span className="ml-2 rounded bg-sand-100 px-1.5 py-0.5 text-[11px] font-normal text-ink-mute">{a.category}</span>}</p>
                    {a.type === "star_rating" && typeof v === "number" ? (
                      <p className="mt-1 flex items-center gap-2 text-sm"><span className="flex" aria-hidden>{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-4 w-4 ${i <= v ? "fill-clay-400 text-clay-500" : "text-sand-300"}`} />)}</span>{answerToText({ type: a.type, config: cfg }, v)}</p>
                    ) : isRating(a.type) ? <p className="mt-1 text-sm tabular-nums">{answerToText({ type: a.type, config: cfg }, v)}</p>
                    : <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{answerToText({ type: a.type, config: cfg }, v) || "—"}</p>}
                  </li>
                );
              })}
              {answers.length === 0 && <li className="px-5 py-6 text-sm text-ink-mute">No answers were recorded.</li>}
            </ol>
          </section>
        </div>

        <div className="space-y-5">
          {me.canWrite && (
            <section className="card space-y-4 p-5" aria-label="Review and resolution">
              <h2 className="font-sans text-sm font-semibold">Review</h2>
              <ActionForm action={setReviewed}><input type="hidden" name="id" value={id} /><input type="hidden" name="reviewed" value={f.reviewStatus === "reviewed" ? "0" : "1"} /><SubmitButton className="btn-outline btn-sm w-full">{f.reviewStatus === "reviewed" ? "Mark as unreviewed" : "Mark as reviewed"}</SubmitButton></ActionForm>
              <div className="flex flex-wrap gap-2">
                {f.resolution !== "resolved" && <ActionForm action={setResolution}><input type="hidden" name="id" value={id} /><input type="hidden" name="resolution" value="resolved" /><SubmitButton className="btn-primary btn-sm">Mark as resolved</SubmitButton></ActionForm>}
                {f.resolution !== "open" && <ActionForm action={setResolution}><input type="hidden" name="id" value={id} /><input type="hidden" name="resolution" value="open" /><SubmitButton className="btn-outline btn-sm">{f.resolution === "resolved" ? "Reopen" : "Flag for follow-up"}</SubmitButton></ActionForm>}
                {f.resolution === "open" && <ActionForm action={setResolution}><input type="hidden" name="id" value={id} /><input type="hidden" name="resolution" value="none" /><SubmitButton className="btn-outline btn-sm">No follow-up needed</SubmitButton></ActionForm>}
              </div>
              {f.resolvedAt && <p className="text-xs text-ink-mute">Resolved {fmtDate(f.resolvedAt)}{f.resolvedBy ? ` by ${f.resolvedBy}` : ""}</p>}
            </section>
          )}

          <section className="card p-5" aria-label="Internal notes">
            <h2 className="font-sans text-sm font-semibold">Internal notes</h2>
            <p className="text-xs text-ink-mute">Visible to administrators only, never to the person who gave the feedback.</p>
            {me.canWrite && (
              <ActionForm action={addNote} className="mt-3"><input type="hidden" name="id" value={id} /><label htmlFor="note" className="sr-only">New note</label><textarea id="note" name="body" rows={3} maxLength={2000} className="field" placeholder="e.g. Called the guest, offered a refund of the laundry fee." /><div className="mt-2"><SubmitButton>Add note</SubmitButton></div></ActionForm>
            )}
            <ul className="mt-4 space-y-3">{notes.map((n) => <li key={n.id} className="rounded-xl bg-sand-50 p-3 text-sm"><p className="whitespace-pre-line">{n.body}</p><p className="mt-1 text-xs text-ink-mute">{n.authorName} · {fmtDate(n.createdAt)}</p></li>)}{notes.length === 0 && <li className="text-sm text-ink-mute">No notes yet.</li>}</ul>
          </section>

          <section className="card p-5" aria-label="AI summary">
            <div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-clay-600" aria-hidden /><h2 className="font-sans text-sm font-semibold">AI summary</h2></div>
            {summary ? (
              <div className="mt-3 rounded-xl border border-dashed border-clay-300 bg-clay-50/50 p-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-clay-700">AI-generated · not the respondent&apos;s words</p>
                <p className="whitespace-pre-line text-sm">{summary.content}</p>
                <p className="mt-2 text-xs text-ink-mute">{fmtDate(summary.createdAt)} · {summary.model}</p>
              </div>
            ) : <p className="mt-2 text-sm text-ink-mute">No summary yet.</p>}
            {me.canWrite && (aiConfigured() ? <ActionForm action={summarizeFeedbackAction} className="mt-3"><input type="hidden" name="id" value={id} /><SubmitButton className="btn-outline btn-sm" pendingText="Summarising…">{summary ? "Regenerate" : "Generate summary"}</SubmitButton></ActionForm> : <p className="mt-3 text-xs text-ink-mute">AI is not configured (GROQ_API_KEY).</p>)}
          </section>

          {me.canWrite && (
            <section className="card p-5" aria-label="Danger zone">
              <h2 className="font-sans text-sm font-semibold text-red-800">Delete this record</h2>
              <p className="mt-1 text-xs text-ink-mute">Permanently removes the response, its answers and notes. Use for data-removal requests.</p>
              <div className="mt-3"><ConfirmAction action={deleteFeedback} fields={hidden} label="Delete record" title="Delete this feedback response?" description="This cannot be undone. The response, answers, notes and AI summary will be permanently removed." confirmLabel="Delete permanently" danger className="btn-outline btn-sm !border-red-300 !text-red-800" /></div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
const Item = ({ k, v }: { k: string; v: string }) => <div><dt className="text-xs text-ink-mute">{k}</dt><dd className="font-medium">{v}</dd></div>;
