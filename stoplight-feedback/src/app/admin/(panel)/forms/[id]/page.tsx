import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BarChart3, CheckCircle2, Clock, Download, ExternalLink, FileUp, PenLine, Power, PowerOff, Trash2, Archive, ArchiveRestore, MessageSquare } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formPath, getFormState } from "@/lib/forms/server";
import { AUDIENCES } from "@/lib/forms/slug";
import { fmtDate } from "@/lib/utils";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { CopyLink } from "@/components/admin/CopyLink";
import { deleteForm, removeSource, setArchived, setFormOnline, setOfferDownload, updateFormDetails } from "../actions";
import { UploadPdfForm } from "../UploadPdfForm";

export const metadata = { title: "Feedback form" };
type SP = Promise<Record<string, string | string[] | undefined>>;

const STATUS = {
  live: { label: "Live on the website", cls: "bg-forest-50 text-forest-800 ring-forest-200", dot: "bg-forest-600", text: "Visitors can fill in this form at its own link." },
  offline: { label: "Offline", cls: "bg-clay-50 text-clay-900 ring-clay-200", dot: "bg-clay-500", text: "The form is published but switched off. Visitors see “coming soon”." },
  "coming-soon": { label: "Not published yet", cls: "bg-stop-50 text-stop-700 ring-stop-100", dot: "bg-stop-500", text: "No questions are live yet. Upload a PDF or build the form below to go live." },
  archived: { label: "Archived", cls: "bg-sand-100 text-ink-soft ring-sand-300", dot: "bg-ink-mute", text: "Finished. It takes no new answers and is hidden from the public. Responses and reports are kept." },
} as const;

export default async function OneForm({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const published = Number(one("published")) || 0;
  const s = await getFormState(id);
  if (!s) notFound();
  const st = STATUS[s.status];
  const canWrite = me.canWrite;
  const archived = s.status === "archived";
  const path = formPath(s.form);

  return (
    <div className="space-y-6">
      <Link href="/admin/forms" className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> All feedback forms</Link>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">{s.form.audience ?? "Feedback form"}</p>
        <h1 className="text-2xl">{s.form.title}</h1>
        {s.form.description && <p className="text-sm text-ink-mute">{s.form.description}</p>}
      </div>

      {one("created") && <p className="flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-3 text-sm text-forest-800 ring-1 ring-forest-200" role="status"><CheckCircle2 className="h-4 w-4" aria-hidden /> Form created. Now build its questions or upload a PDF below.</p>}
      {published > 0 && <p className="flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-3 text-sm text-forest-800 ring-1 ring-forest-200" role="status"><CheckCircle2 className="h-4 w-4" aria-hidden /> Imported {published} question{published === 1 ? "" : "s"} and published the form. It is now live.</p>}

      <section className="card p-5" aria-label="Form status">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ring-1 ${st.cls}`}><span className={`h-2.5 w-2.5 rounded-full ${st.dot}`} aria-hidden />{st.label}</span>
          <p className="text-sm text-ink-soft">{st.text}</p>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-ink-mute">Published version</dt><dd className="font-medium">{s.pub ? `v${s.pub.versionNumber} · ${s.published.length} questions` : "None yet"}</dd></div>
          <div><dt className="text-xs text-ink-mute">Published on</dt><dd className="font-medium">{s.pub?.publishedAt ? fmtDate(s.pub.publishedAt, false) : "—"}</dd></div>
          <div><dt className="text-xs text-ink-mute">Responses so far</dt><dd className="font-medium">{s.responses}</dd></div>
          <div><dt className="text-xs text-ink-mute">Draft</dt><dd className="font-medium">{s.draft ? <span className="text-clay-700">{s.draftQs?.length ?? 0} questions, unpublished</span> : "None"}</dd></div>
        </dl>
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg bg-sand-50 px-3 py-2 text-sm">
          <span className="text-xs text-ink-mute">Link to share or turn into a QR code:</span>
          <code className="break-all font-mono text-xs text-forest-800">{path}</code>
          <CopyLink path={path} />
        </div>
        <div className="mt-5 flex flex-wrap items-start gap-2">
          {!archived && <Link href={`/admin/forms/${s.form.id}/edit`} className="btn-primary btn-sm"><PenLine className="h-3.5 w-3.5" aria-hidden /> {s.pub || s.draft ? "Edit questions" : "Build the form"}</Link>}
          <Link href={`/admin?form=${s.form.id}`} className="btn-outline btn-sm"><BarChart3 className="h-3.5 w-3.5" aria-hidden /> Analytics</Link>
          <Link href={`/admin/feedback?form=${s.form.id}`} className="btn-outline btn-sm"><MessageSquare className="h-3.5 w-3.5" aria-hidden /> Responses</Link>
          <Link href={path} target="_blank" className="btn-outline btn-sm"><ExternalLink className="h-3.5 w-3.5" aria-hidden /> View public page<span className="sr-only"> (opens in a new tab)</span></Link>
          {canWrite && s.pub && s.status === "live" && (
            <ConfirmAction action={setFormOnline} fields={{ formId: s.form.id, online: "0" }} label={<><PowerOff className="h-3.5 w-3.5" aria-hidden /> Take offline</>} title="Take the form offline?" description="Visitors will see “coming soon” at this form's link until you put it back online. Existing responses are kept." confirmLabel="Take offline" />
          )}
          {canWrite && s.pub && s.status === "offline" && (
            <ActionForm action={setFormOnline}><input type="hidden" name="formId" value={s.form.id} /><input type="hidden" name="online" value="1" /><SubmitButton className="btn-primary btn-sm"><Power className="h-3.5 w-3.5" aria-hidden /> Put back online</SubmitButton></ActionForm>
          )}
        </div>
      </section>

      {canWrite && (
        <section className="card p-5" aria-label="Form details">
          <h2 className="font-sans text-sm font-semibold">Name and address</h2>
          <ActionForm action={updateFormDetails} className="mt-3 grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="formId" value={s.form.id} />
            <div><label htmlFor="d-title" className="label">Name of the form</label><input id="d-title" name="title" required minLength={3} maxLength={120} defaultValue={s.form.title} className="field" /></div>
            <div><label htmlFor="d-aud" className="label">Who is it for?</label><select id="d-aud" name="audience" defaultValue={s.form.audience ?? ""} className="field"><option value="">Not set</option>{AUDIENCES.map((a) => <option key={a}>{a}</option>)}</select></div>
            <div><label htmlFor="d-slug" className="label">Web address</label><div className="flex items-center gap-1.5"><span className="text-sm text-ink-mute">/feedback/</span><input id="d-slug" name="slug" maxLength={60} defaultValue={s.form.slug ?? ""} className="field" /></div><p className="hint">Letters, numbers and dashes. Changing it breaks links and QR codes that already use the old one.</p></div>
            <div><label htmlFor="d-desc" className="label">Private note <span className="font-normal text-ink-mute">(only the team sees it)</span></label><input id="d-desc" name="description" maxLength={300} defaultValue={s.form.description ?? ""} placeholder="e.g. Camp 2026, ages 12 to 16" className="field" /></div>
            <div className="sm:col-span-2"><SubmitButton className="btn-primary btn-sm">Save details</SubmitButton></div>
          </ActionForm>
        </section>
      )}

      {canWrite && !archived && (
        <section className="card p-5" aria-label="Upload a PDF">
          <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700"><FileUp className="h-5 w-5" aria-hidden /></span><h2 className="text-lg">Upload a PDF for this form</h2></div>
          <p className="mt-3 text-sm text-ink-soft">Upload your paper feedback form. We read the questions, tick boxes, rating scales and blanks and turn them into this online form as a draft you can edit before it goes live. Fillable PDFs work too.</p>
          <UploadPdfForm formId={s.form.id} hasDraft={!!s.draft} />
          <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium text-forest-700">Tips for the best result</summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
              <li>Save the PDF from Word or Google Docs rather than scanning paper. Scanned images contain no text to read.</li>
              <li>Number your questions and end them with a question mark or a colon.</li>
              <li>Use ☐ boxes for choices, a row of <em>1 2 3 4 5</em> or <em>Poor … Excellent</em> for ratings, and ____ for write-in answers.</li>
              <li>Use ALL CAPS titles for sections. They become the headings of each page.</li>
            </ul>
          </details>
        </section>
      )}

      {s.source && (
        <section className="card p-5" aria-label="Uploaded PDF">
          <h2 className="font-sans text-sm font-semibold">Uploaded PDF</h2>
          <p className="mt-2 text-sm"><span className="font-medium">{s.source.fileName}</span> <span className="text-ink-mute">· {(s.source.sizeBytes / 1024).toFixed(0)} KB · {s.source.questionCount} question{s.source.questionCount === 1 ? "" : "s"} found · uploaded {fmtDate(s.source.createdAt, false)}{s.source.uploadedBy ? ` by ${s.source.uploadedBy}` : ""}</span></p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <a href={`/api/admin/form-source?form=${s.form.id}`} className="btn-outline btn-sm"><Download className="h-3.5 w-3.5" aria-hidden /> Download</a>
            {canWrite && <>
              <ActionForm action={setOfferDownload}><input type="hidden" name="formId" value={s.form.id} /><input type="hidden" name="offer" value={s.source.offerDownload ? "0" : "1"} /><SubmitButton className="btn-outline btn-sm">{s.source.offerDownload ? "Stop offering it to visitors" : "Offer it to visitors as a printable copy"}</SubmitButton></ActionForm>
              <ConfirmAction action={removeSource} fields={{ formId: s.form.id }} label={<><Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove</>} title="Remove the uploaded PDF?" description="Only the stored PDF is deleted. The online form and all responses stay as they are." confirmLabel="Remove" danger className="btn-outline btn-sm !border-red-300 !text-red-800" />
            </>}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-mute"><Clock className="h-3.5 w-3.5" aria-hidden /> {s.source.offerDownload ? "Visitors currently see a “Download printable PDF” link on this form's page." : "Visitors cannot see this PDF."}</p>
        </section>
      )}

      {canWrite && (
        <section className="card p-5" aria-label="Finish or remove this form">
          <h2 className="font-sans text-sm font-semibold">Finished with this form?</h2>
          <p className="mt-1 text-sm text-ink-soft">Archive it when the camp, term or year is over. Nobody can answer it any more, but every response and report stays available. A form with no responses can be deleted.</p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            {archived ? (
              <ActionForm action={setArchived}><input type="hidden" name="formId" value={s.form.id} /><input type="hidden" name="archive" value="0" /><SubmitButton className="btn-primary btn-sm"><ArchiveRestore className="h-3.5 w-3.5" aria-hidden /> Restore this form</SubmitButton></ActionForm>
            ) : (
              <ConfirmAction action={setArchived} fields={{ formId: s.form.id, archive: "1" }} label={<><Archive className="h-3.5 w-3.5" aria-hidden /> Archive this form</>} title="Archive this form?" description={`It will stop taking answers and disappear from the public list. Its ${s.responses} response${s.responses === 1 ? "" : "s"} and reports stay available, and you can restore it any time.`} confirmLabel="Archive" />
            )}
            {s.responses === 0 && <ConfirmAction action={deleteForm} fields={{ formId: s.form.id }} label={<><Trash2 className="h-3.5 w-3.5" aria-hidden /> Delete</>} title="Delete this form?" description="The form and its questions will be removed for good." confirmLabel="Delete" danger className="btn-outline btn-sm !border-red-300 !text-red-800" />}
          </div>
        </section>
      )}
    </div>
  );
}
