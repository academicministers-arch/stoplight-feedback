import "server-only";
import { asc, count, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { feedback, formQuestions, formSources, formVersions, forms } from "@/lib/db/schema";
import { safeJson, uid } from "@/lib/utils";
import type { QConfig, QDef } from "./types";

export const FORM_KIND = "feedback" as const;
export const DEFAULT_TITLE = "Share your feedback";

const toDef = (r: typeof formQuestions.$inferSelect): QDef => ({ key: r.key, type: r.type, label: r.label, description: r.description, required: r.required, category: r.category, isOverall: r.isOverall, config: safeJson<QConfig>(r.config, {}) });
export const loadQuestions = async (versionId: string) => (await db.select().from(formQuestions).where(eq(formQuestions.versionId, versionId)).orderBy(asc(formQuestions.position))).map(toDef);

/** Metadata about the uploaded PDF. The PDF itself (the big column) is never loaded here. */
export async function getSourceMeta(formId: string) {
  const [s] = await db.select({ id: formSources.id, fileName: formSources.fileName, sizeBytes: formSources.sizeBytes, questionCount: formSources.questionCount, offerDownload: formSources.offerDownload, uploadedBy: formSources.uploadedBy, createdAt: formSources.createdAt }).from(formSources).where(eq(formSources.formId, formId)).limit(1);
  return s ?? null;
}

/** Everything the admin editor needs. Creates the (empty) form record the first time. */
export async function getFormState() {
  let [form] = await db.select().from(forms).where(eq(forms.kind, FORM_KIND)).limit(1);
  if (!form) {
    await db.insert(forms).values({ id: uid(), kind: FORM_KIND, title: DEFAULT_TITLE }).onConflictDoNothing();
    [form] = await db.select().from(forms).where(eq(forms.kind, FORM_KIND)).limit(1);
  }
  const [pub] = form.publishedVersionId ? await db.select().from(formVersions).where(eq(formVersions.id, form.publishedVersionId)) : [];
  const [draft] = form.draftVersionId ? await db.select().from(formVersions).where(eq(formVersions.id, form.draftVersionId)) : [];
  const published = pub ? await loadQuestions(pub.id) : [];
  const draftQs = draft ? await loadQuestions(draft.id) : null;
  const [{ n }] = await db.select({ n: count() }).from(feedback).where(eq(feedback.kind, FORM_KIND));
  const source = await getSourceMeta(form.id);
  const status: "live" | "offline" | "coming-soon" = !pub ? "coming-soon" : form.paused ? "offline" : "live";
  return { form, pub, draft, published, draftQs, responses: n, source, status };
}

/**
 * The form visitors can fill in right now, or null when the website should say "coming soon":
 * nothing published yet, or the admin switched the form off.
 */
export async function getLiveForm() {
  const [form] = await db.select().from(forms).where(eq(forms.kind, FORM_KIND)).limit(1);
  if (!form?.publishedVersionId || form.paused) return null;
  const [ver] = await db.select().from(formVersions).where(eq(formVersions.id, form.publishedVersionId)).limit(1);
  if (!ver) return null;
  const source = await getSourceMeta(form.id);
  return { form, ver, questions: await loadQuestions(ver.id), source: source?.offerDownload ? source : null };
}
