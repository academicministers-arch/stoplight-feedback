import "server-only";
import { and, asc, count, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { feedback, formQuestions, formSources, formVersions, forms } from "@/lib/db/schema";
import { safeJson, uid } from "@/lib/utils";
import { isAudience, pickSlug } from "./slug";
import type { QConfig, QDef } from "./types";

/** Every form is stored with this kind. Forms are told apart by id and slug. */
export const FORM_KIND = "feedback" as const;
export const DEFAULT_TITLE = "Share your feedback";

export type FormRow = typeof forms.$inferSelect;
export type FormStatus = "live" | "offline" | "coming-soon" | "archived";
export const formStatus = (f: Pick<FormRow, "publishedVersionId" | "paused" | "archived">): FormStatus =>
  f.archived ? "archived" : !f.publishedVersionId ? "coming-soon" : f.paused ? "offline" : "live";
/** The address visitors use. */
export const formPath = (f: Pick<FormRow, "slug" | "id">) => `/feedback/${f.slug ?? f.id}`;

const toDef = (r: typeof formQuestions.$inferSelect): QDef => ({ key: r.key, type: r.type, label: r.label, description: r.description, required: r.required, category: r.category, isOverall: r.isOverall, config: safeJson<QConfig>(r.config, {}) });
export const loadQuestions = async (versionId: string) => (await db.select().from(formQuestions).where(eq(formQuestions.versionId, versionId)).orderBy(asc(formQuestions.position))).map(toDef);

/** Metadata about the uploaded PDF. The PDF itself (the big column) is never loaded here. */
export async function getSourceMeta(formId: string) {
  const [s] = await db.select({ id: formSources.id, fileName: formSources.fileName, sizeBytes: formSources.sizeBytes, questionCount: formSources.questionCount, offerDownload: formSources.offerDownload, uploadedBy: formSources.uploadedBy, createdAt: formSources.createdAt }).from(formSources).where(eq(formSources.formId, formId)).limit(1);
  return s ?? null;
}

export async function getFormById(id: string) {
  if (!id) return null;
  const [f] = await db.select().from(forms).where(eq(forms.id, id)).limit(1);
  return f ?? null;
}

/** Slugs are what visitors type. The id also works so a link can never break. */
export async function getFormBySlug(slug: string) {
  const [f] = await db.select().from(forms).where(eq(forms.slug, slug)).limit(1);
  return f ?? (await getFormById(slug));
}

export async function uniqueSlug(base: string, exceptId?: string) {
  const rows = await db.select({ id: forms.id, slug: forms.slug }).from(forms);
  return pickSlug(base, new Set(rows.filter((r) => r.id !== exceptId && r.slug).map((r) => r.slug!)));
}

export async function createForm(input: { title: string; audience?: string | null; description?: string | null }) {
  const id = uid();
  const title = input.title.trim().slice(0, 120) || DEFAULT_TITLE;
  const slug = await uniqueSlug(title);
  await db.insert(forms).values({ id, kind: FORM_KIND, title, slug, audience: isAudience(input.audience) ? input.audience : null, description: input.description?.trim().slice(0, 300) || null });
  return { id, slug, title };
}

/** Light list for pickers and filters: every form, newest first, archived last. */
export const listFormsLite = () => db.select({ id: forms.id, title: forms.title, slug: forms.slug, audience: forms.audience, archived: forms.archived, publishedVersionId: forms.publishedVersionId, paused: forms.paused }).from(forms).orderBy(asc(forms.archived), desc(forms.createdAt));

/** Every form with all-time totals, for the admin list. */
export async function listFormsWithStats() {
  const [rows, stats] = await Promise.all([
    db.select().from(forms).orderBy(asc(forms.archived), desc(forms.createdAt)),
    db.all<{ id: string; n: number; avg: number | null; last: number | null; unreviewed: number | null }>(sql`
      select form_id id, count(*) n, avg(overall_rating) avg, max(created_at) last, sum(review_status = 'unreviewed') unreviewed from feedback where form_id is not null group by form_id`),
  ]);
  const by = new Map(stats.map((s) => [s.id, s]));
  return rows.map((f) => {
    const s = by.get(f.id);
    return { form: f, status: formStatus(f), responses: Number(s?.n ?? 0), avg: s?.avg == null ? null : Math.round(Number(s.avg) * 10) / 10, last: s?.last ? new Date(Number(s.last) * 1000) : null, unreviewed: Number(s?.unreviewed ?? 0) };
  });
}

/** Everything the admin editor needs for one form. Null when the form does not exist. */
export async function getFormState(formId: string) {
  const form = await getFormById(formId);
  if (!form) return null;
  const [pub] = form.publishedVersionId ? await db.select().from(formVersions).where(eq(formVersions.id, form.publishedVersionId)) : [];
  const [draft] = form.draftVersionId ? await db.select().from(formVersions).where(eq(formVersions.id, form.draftVersionId)) : [];
  const published = pub ? await loadQuestions(pub.id) : [];
  const draftQs = draft ? await loadQuestions(draft.id) : null;
  const [{ n }] = await db.select({ n: count() }).from(feedback).where(eq(feedback.formId, form.id));
  const source = await getSourceMeta(form.id);
  return { form, pub, draft, published, draftQs, responses: n, source, status: formStatus(form) };
}

async function loadLive(form: FormRow) {
  if (!form.publishedVersionId || form.paused || form.archived) return null;
  const [ver] = await db.select().from(formVersions).where(eq(formVersions.id, form.publishedVersionId)).limit(1);
  if (!ver) return null;
  const source = await getSourceMeta(form.id);
  return { form, ver, questions: await loadQuestions(ver.id), source: source?.offerDownload ? source : null };
}

/**
 * The form visitors can fill in right now, or null when the website should say "coming soon" or "closed":
 * not found, nothing published yet, switched off, or archived.
 */
export async function getLiveForm(slug: string) {
  const form = await getFormBySlug(slug);
  return form ? loadLive(form) : null;
}

/** Forms open to the public, for the Feedback page. The private description is never selected. */
export async function listLiveForms() {
  return db.select({ id: forms.id, slug: forms.slug, title: forms.title, audience: forms.audience, intro: formVersions.intro })
    .from(forms).innerJoin(formVersions, eq(formVersions.id, forms.publishedVersionId))
    .where(and(eq(forms.paused, false), eq(forms.archived, false)))
    .orderBy(asc(forms.audience), desc(forms.createdAt));
}
