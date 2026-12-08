"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { count, eq, max } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { feedback, formQuestions, formSources, formVersions, forms, type QuestionType } from "@/lib/db/schema";
import { assertAdmin } from "@/lib/auth";
import { validateDefinition } from "@/lib/forms/logic";
import { createForm, getFormById, uniqueSlug } from "@/lib/forms/server";
import { isAudience, slugify } from "@/lib/forms/slug";
import { importPdf, isPdf, MAX_PDF_BYTES, normalizePdf } from "@/lib/forms/pdf-import";
import { QUESTION_TYPES, TOPICS, isRating, type QConfig, type QDef } from "@/lib/forms/types";
import { rateLimit } from "@/lib/rate-limit";
import { uid } from "@/lib/utils";
import type { ActionResult } from "@/components/admin/ui";

type Payload = { title?: string; intro?: string; questions?: unknown[] };
const TYPES = QUESTION_TYPES.map((t) => t.value);
const clip = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");

/** Never trust the editor: rebuild every question from known fields only. */
function clean(raw: unknown[]): QDef[] {
  return raw.slice(0, 40).map((r) => {
    const q = (r ?? {}) as Record<string, unknown>;
    const type = TYPES.includes(q.type as QuestionType) ? (q.type as QuestionType) : "short_text";
    const c = (q.config ?? {}) as Record<string, unknown>;
    const config: QConfig = {};
    if (type === "single_choice" || type === "multiple_choice") {
      const seen = new Set<string>();
      config.options = (Array.isArray(c.options) ? c.options : []).slice(0, 15).map((o: any) => {
        let value = /^[A-Za-z0-9_-]{1,40}$/.test(String(o?.value)) ? String(o.value) : `o_${uid().slice(0, 8)}`;
        if (seen.has(value)) value = `o_${uid().slice(0, 8)}`;
        seen.add(value);
        return { value, label: clip(o?.label, 100) };
      });
    }
    if (type === "star_rating" && Array.isArray(c.scaleLabels) && c.scaleLabels.length === 5) config.scaleLabels = c.scaleLabels.map((x) => clip(x, 30));
    if (type === "numeric_rating") {
      config.min = Number(c.min ?? 1); config.max = Number(c.max ?? 10);
      config.minLabel = clip(c.minLabel, 40) || undefined; config.maxLabel = clip(c.maxLabel, 40) || undefined;
      const span = config.max - config.min + 1;
      if (Array.isArray(c.scaleLabels) && c.scaleLabels.length === span && span >= 2 && span <= 10) config.scaleLabels = c.scaleLabels.map((x: unknown) => clip(x, 30));
    }
    if (c.newPage === true) { config.newPage = true; const sec = clip(c.section, 80); if (sec) config.section = sec; }
    const key = /^[A-Za-z0-9_-]{1,40}$/.test(String(q.key)) ? String(q.key) : `q_${uid().slice(0, 8)}`;
    const category = typeof q.category === "string" && (TOPICS as readonly string[]).includes(q.category) ? q.category : null;
    return { key, type, label: clip(q.label, 300), description: clip(q.description, 300) || null, required: q.required === true, category, isOverall: q.isOverall === true && isRating(type), config };
  });
}

function parse(fd: FormData): { title: string; intro: string; questions: QDef[]; error?: string } {
  try {
    const p = JSON.parse(String(fd.get("payload") ?? "{}")) as Payload;
    const questions = clean(Array.isArray(p.questions) ? p.questions : []);
    const problems = validateDefinition(questions);
    return { title: clip(p.title, 120), intro: clip(p.intro, 400), questions, error: problems.length ? problems.join(" ") : undefined };
  } catch { return { title: "", intro: "", questions: [], error: "The form could not be read. Reload the page and try again." }; }
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function writeDraft(tx: Tx, formId: string, title: string, intro: string, questions: QDef[]) {
  const [form] = await tx.select().from(forms).where(eq(forms.id, formId));
  if (!form) throw new Error("Form not found.");
  let versionId = form.draftVersionId;
  if (versionId) {
    await tx.delete(formQuestions).where(eq(formQuestions.versionId, versionId));
    await tx.update(formVersions).set({ title: title || null, intro }).where(eq(formVersions.id, versionId));
  } else {
    const [{ m }] = await tx.select({ m: max(formVersions.versionNumber) }).from(formVersions).where(eq(formVersions.formId, form.id));
    versionId = uid();
    await tx.insert(formVersions).values({ id: versionId, formId: form.id, versionNumber: (m ?? 0) + 1, status: "draft", title: title || null, intro });
    await tx.update(forms).set({ draftVersionId: versionId }).where(eq(forms.id, form.id));
  }
  if (questions.length) await tx.insert(formQuestions).values(questions.map((q, i) => ({ id: uid(), versionId: versionId!, key: q.key, position: i, type: q.type, label: q.label, description: q.description ?? null, required: q.required, category: q.category ?? null, isOverall: q.isOverall, config: JSON.stringify(q.config) })));
  return { form, versionId };
}

async function publishDraft(tx: Tx, formId: string, title: string, intro: string, questions: QDef[], by: string) {
  const { form, versionId } = await writeDraft(tx, formId, title, intro, questions);
  if (form.publishedVersionId) await tx.update(formVersions).set({ status: "archived" }).where(eq(formVersions.id, form.publishedVersionId));
  await tx.update(formVersions).set({ status: "published", publishedAt: new Date(), publishedBy: by }).where(eq(formVersions.id, versionId));
  await tx.update(forms).set({ publishedVersionId: versionId, draftVersionId: null, paused: false, ...(title ? { title } : {}), updatedAt: new Date() }).where(eq(forms.id, form.id));
}

const refresh = () => { revalidatePath("/admin/forms", "layout"); revalidatePath("/admin"); revalidatePath("/feedback", "layout"); revalidatePath("/"); };
const formIdOf = (fd: FormData) => String(fd.get("formId") ?? "").slice(0, 64);

export async function saveDraft(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const formId = formIdOf(fd);
  if (!(await getFormById(formId))) return { error: "This form no longer exists. Go back to the forms list." };
  const p = parse(fd);
  if (p.questions.length === 0 && p.error) return { error: p.error };
  await db.transaction((tx) => writeDraft(tx, formId, p.title, p.intro, p.questions));
  refresh();
  return { ok: "Draft saved. Visitors still see the published version until you publish." };
}

export async function publishForm(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let me; try { me = await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const formId = formIdOf(fd);
  const form = await getFormById(formId);
  if (!form) return { error: "This form no longer exists. Go back to the forms list." };
  if (form.archived) return { error: "This form is archived. Restore it from the forms list before publishing changes." };
  const p = parse(fd);
  if (p.error) return { error: p.error };
  await db.transaction((tx) => publishDraft(tx, formId, p.title, p.intro, p.questions, me.name));
  refresh();
  return { ok: "Published. The form is now live on the website. Earlier responses keep their original questions." };
}

export async function discardDraft(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const form = await getFormById(formIdOf(fd));
  if (form?.draftVersionId) {
    await db.delete(formVersions).where(eq(formVersions.id, form.draftVersionId));
    await db.update(forms).set({ draftVersionId: null }).where(eq(forms.id, form.id));
  }
  refresh();
  return { ok: "Draft discarded." };
}

/** Take the published form offline (the website shows "coming soon") or put it back online. */
export async function setFormOnline(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const online = fd.get("online") === "1";
  const form = await getFormById(formIdOf(fd));
  if (!form?.publishedVersionId) return { error: "There is no published form yet." };
  if (form.archived) return { error: "This form is archived. Restore it first." };
  await db.update(forms).set({ paused: !online, updatedAt: new Date() }).where(eq(forms.id, form.id));
  refresh();
  return { ok: online ? "The form is back online." : "The form is offline. Visitors see “coming soon”." };
}

export async function setOfferDownload(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const form = await getFormById(formIdOf(fd));
  if (!form) return { error: "Form not found." };
  await db.update(formSources).set({ offerDownload: fd.get("offer") === "1" }).where(eq(formSources.formId, form.id));
  refresh();
  return { ok: fd.get("offer") === "1" ? "The printable PDF is now offered on the feedback page." : "The printable PDF is no longer shown to visitors." };
}

export async function removeSource(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const form = await getFormById(formIdOf(fd));
  if (form) await db.delete(formSources).where(eq(formSources.formId, form.id));
  refresh();
  return { ok: "The uploaded PDF was removed. The online form is not affected." };
}

/** The problem is the uploaded file. The admin can fix it by choosing a different or re-saved PDF. */
const fileProblem = (code: string, msg: string): ActionResult => ({ error: `PDF FILE PROBLEM (${code}): ${msg}` });
/** The problem is on our side (server, database, library). The reference id also appears in the server log. */
function systemProblem(code: string, msg: string, e?: unknown): ActionResult {
  const ref = uid().slice(0, 8);
  console.error(`[uploadPdf] SYSTEM PROBLEM ${code} ref=${ref}`, e);
  return { error: `SYSTEM PROBLEM, not your PDF (${code}, ref ${ref}): ${msg} Your file is probably fine. Try once more, and if it happens again send this message to the developer.` };
}
const isRedirect = (e: unknown) => typeof (e as { digest?: unknown })?.digest === "string" && String((e as { digest: string }).digest).startsWith("NEXT_REDIRECT");

/**
 * Upload a PDF and turn it into an editable online form. The result is saved as a DRAFT for review,
 * unless "publish now" is ticked and the imported form is complete enough to go live.
 */
export async function uploadPdf(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { return await uploadPdfInner(fd); }
  catch (e) { if (isRedirect(e)) throw e; return systemProblem("SYS-UNEXPECTED", "Something unexpected went wrong while importing.", e); }
}

async function uploadPdfInner(fd: FormData): Promise<ActionResult> {
  let me; try { me = await assertAdmin("admin"); } catch (e) { return { error: `PERMISSION PROBLEM (AUTH): ${(e as Error).message} Sign in again as an admin who can edit.` }; }
  if (!rateLimit(`pdf:${me.id}`, 20, 60 * 60_000).ok) return fileProblem("LIMIT", "Too many uploads in the last hour (20 is the maximum). Wait a little and try again. This is a safety limit, not a fault.");
  const file = fd.get("pdf");
  if (!(file instanceof File) || file.size === 0) return fileProblem("FILE-EMPTY", "No file was received, or the file is empty (0 KB). Choose the PDF again and make sure it opens on your computer first.");
  if (file.size > MAX_PDF_BYTES) return fileProblem("FILE-TOO-BIG", `This file is ${(file.size / 1048576).toFixed(1)} MB. The limit is ${MAX_PDF_BYTES / 1048576} MB. Compress it or remove images, then upload again.`);
  let bytes: Uint8Array;
  try { bytes = new Uint8Array(await file.arrayBuffer()); } catch (e) { return systemProblem("SYS-READ-UPLOAD", "The server could not read the uploaded file.", e); }
  if (!isPdf(bytes)) return fileProblem("FILE-NOT-PDF", `“${file.name.slice(0, 60)}” is not a real PDF (it may be a renamed Word, image or other file). Open it and use “Save as PDF” or “Print → Save as PDF”, then upload that file.`);
  bytes = normalizePdf(bytes);

  let result;
  try { result = await importPdf(bytes); } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/password|encrypt/i.test(m)) return fileProblem("FILE-LOCKED", "This PDF is password-protected. Remove the password and upload it again.");
    if (/invalid pdf|bad xref|unexpected|malformed|missing|end of file|header/i.test(m)) return fileProblem("FILE-DAMAGED", "This PDF looks damaged or incomplete. Re-save it as a new PDF (Print → Save as PDF) and upload again.");
    return systemProblem("SYS-PDF-READER", "The PDF reader failed on this file. It may be a rare PDF layout or a server fault.", e);
  }

  // A form id means "replace this form's questions". No id means "make a brand new form from this PDF".
  const givenId = formIdOf(fd);
  let formId = givenId;
  if (givenId) { if (!(await getFormById(givenId))) return fileProblem("FORM-GONE", "The form you were editing no longer exists. Go back to the forms list and try again."); }
  else {
    if (!result.questions.length) return fileProblem("FILE-NO-QUESTIONS", `The PDF opened correctly, but no questions could be recognised, so no new form was created. ${result.warnings.at(-1) ?? ""}`);
    const audience = String(fd.get("audience") ?? "");
    const base = String(fd.get("title") ?? "").trim() || result.title || file.name.replace(/\.pdf$/i, "");
    try { formId = (await createForm({ title: base, audience: isAudience(audience) ? audience : null })).id; }
    catch (e) { return systemProblem("SYS-DATABASE", "The PDF was read fine, but creating the new form failed.", e); }
  }
  const state = { form: { id: formId } };
  const fileName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "form.pdf";
  const offer = fd.get("offer") === "on";
  const publishNow = fd.get("publishNow") === "on";
  const problems = validateDefinition(result.questions);

  try {
  await db.transaction(async (tx) => {
    await tx.insert(formSources).values({ id: uid(), formId: state.form.id, fileName, sizeBytes: file.size, data: Buffer.from(bytes).toString("base64"), questionCount: result.questions.length, offerDownload: offer, uploadedBy: me.name })
      .onConflictDoUpdate({ target: formSources.formId, set: { fileName, sizeBytes: file.size, data: Buffer.from(bytes).toString("base64"), questionCount: result.questions.length, offerDownload: offer, uploadedBy: me.name, createdAt: new Date() } });
    if (result.questions.length) await writeDraft(tx, formId, result.title, result.intro, result.questions);
  });
  } catch (e) {
    return systemProblem("SYS-DATABASE", "The PDF was read fine, but saving it to the database failed (database connection or storage).", e);
  }
  refresh();

  if (!result.questions.length) return fileProblem("FILE-NO-QUESTIONS", `The PDF opened correctly, but no questions could be recognised. ${result.warnings.at(-1) ?? ""} The upload itself worked and the PDF was kept for reference.`);
  if (publishNow && problems.length === 0) {
    await db.transaction((tx) => publishDraft(tx, formId, result.title, result.intro, result.questions, me.name));
    refresh();
    redirect(`/admin/forms/${formId}?published=${result.questions.length}`);
  }
  redirect(`/admin/forms/${formId}/edit?imported=${result.questions.length}&method=${result.method}${publishNow ? "&needsfix=1" : ""}`);
}


/* ------------------------------ many forms: create, rename, archive, delete ------------------------------ */

const clipText = (fd: FormData, k: string, n: number) => String(fd.get(k) ?? "").trim().slice(0, n);

/** Make a new, empty form and open it. */
export async function createFormAction(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const title = clipText(fd, "title", 120);
  if (title.length < 3) return { error: "Give the form a name of at least 3 letters, for example “Stoplight School, Term 1”." };
  const audience = clipText(fd, "audience", 30);
  const made = await createForm({ title, audience: isAudience(audience) ? audience : null, description: clipText(fd, "description", 300) });
  refresh();
  redirect(`/admin/forms/${made.id}?created=1`);
}

/** Rename a form, change who it is for, its private note and its web address. */
export async function updateFormDetails(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const form = await getFormById(formIdOf(fd));
  if (!form) return { error: "Form not found." };
  const title = clipText(fd, "title", 120);
  if (title.length < 3) return { error: "The name needs at least 3 letters." };
  const audience = clipText(fd, "audience", 30);
  const wanted = slugify(clipText(fd, "slug", 60) || title);
  const slug = wanted === form.slug ? wanted : await uniqueSlug(wanted, form.id);
  await db.update(forms).set({ title, slug, audience: isAudience(audience) ? audience : null, description: clipText(fd, "description", 300) || null, updatedAt: new Date() }).where(eq(forms.id, form.id));
  refresh();
  return { ok: slug !== wanted ? `Saved. The address “${wanted}” was taken, so this form uses /feedback/${slug}.` : `Saved. This form is at /feedback/${slug}.${form.slug && slug !== form.slug ? " Links that used the old address will stop working." : ""}` };
}

/** Archive a finished form (closed to new answers, hidden from the public, analytics kept) or restore it. */
export async function setArchived(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const form = await getFormById(formIdOf(fd));
  if (!form) return { error: "Form not found." };
  const archive = fd.get("archive") === "1";
  await db.update(forms).set({ archived: archive, updatedAt: new Date() }).where(eq(forms.id, form.id));
  refresh();
  return { ok: archive ? "Archived. It no longer takes answers and is hidden from the public. All responses and reports are kept." : "Restored. It is open again if it was published." };
}

/** Delete a form that has no responses. A form with responses can only be archived, so data is never lost by accident. */
export async function deleteForm(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  const form = await getFormById(formIdOf(fd));
  if (!form) return { error: "Form not found." };
  const [{ n }] = await db.select({ n: count() }).from(feedback).where(eq(feedback.formId, form.id));
  if (n > 0) return { error: `This form has ${n} response${n === 1 ? "" : "s"}. Archive it instead so the responses and reports are kept.` };
  await db.delete(forms).where(eq(forms.id, form.id));
  refresh();
  redirect("/admin/forms");
}
