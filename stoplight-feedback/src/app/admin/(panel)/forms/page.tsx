import Link from "next/link";
import { CheckCircle2, Clock, Download, ExternalLink, FileUp, PenLine, PowerOff, Power, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getFormState } from "@/lib/forms/server";
import { fmtDate } from "@/lib/utils";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { removeSource, setFormOnline, setOfferDownload, uploadPdf } from "./actions";

export const metadata = { title: "Feedback form" };
type SP = Promise<Record<string, string | string[] | undefined>>;

const STATUS = {
  live: { label: "Live on the website", cls: "bg-forest-50 text-forest-800 ring-forest-200", dot: "bg-forest-600", text: "Visitors can fill in the form on the Feedback page." },
  offline: { label: "Offline", cls: "bg-clay-50 text-clay-900 ring-clay-200", dot: "bg-clay-500", text: "The form is published but switched off. Visitors see “coming soon”." },
  "coming-soon": { label: "Coming soon", cls: "bg-stop-50 text-stop-700 ring-stop-100", dot: "bg-stop-500", text: "No form yet. Visitors see “Feedback form coming soon”. Upload a PDF or build the form below to go live." },
} as const;

export default async function FormsIndex({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const published = Number(Array.isArray(sp.published) ? sp.published[0] : sp.published) || 0;
  const s = await getFormState();
  const st = STATUS[s.status];
  const canWrite = me.canWrite;

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl">Feedback form</h1><p className="text-sm text-ink-mute">Upload a PDF or build the form here. Changes never alter feedback that was already submitted.</p></div>

      {published > 0 && <p className="flex items-center gap-2 rounded-xl bg-forest-50 px-4 py-3 text-sm text-forest-800 ring-1 ring-forest-200" role="status"><CheckCircle2 className="h-4 w-4" aria-hidden /> Imported {published} question{published === 1 ? "" : "s"} and published the form. It is now live on the website.</p>}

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
        <div className="mt-5 flex flex-wrap items-start gap-2">
          <Link href="/admin/forms/edit" className="btn-primary btn-sm"><PenLine className="h-3.5 w-3.5" aria-hidden /> {s.pub || s.draft ? "Edit questions" : "Build the form"}</Link>
          <Link href="/feedback" target="_blank" className="btn-outline btn-sm"><ExternalLink className="h-3.5 w-3.5" aria-hidden /> View website page<span className="sr-only"> (opens in a new tab)</span></Link>
          {canWrite && s.pub && s.status === "live" && (
            <ConfirmAction action={setFormOnline} fields={{ online: "0" }} label={<><PowerOff className="h-3.5 w-3.5" aria-hidden /> Take offline</>} title="Take the form offline?" description="Visitors will see “Feedback form coming soon” until you put it back online. Existing responses are kept." confirmLabel="Take offline" />
          )}
          {canWrite && s.pub && s.status === "offline" && (
            <ActionForm action={setFormOnline}><input type="hidden" name="online" value="1" /><SubmitButton className="btn-primary btn-sm"><Power className="h-3.5 w-3.5" aria-hidden /> Put back online</SubmitButton></ActionForm>
          )}
        </div>
      </section>

      {canWrite && (
        <section className="grid gap-4 lg:grid-cols-2" aria-label="Create the form">
          <article className="card p-5">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700"><FileUp className="h-5 w-5" aria-hidden /></span><h2 className="text-lg">Upload a PDF</h2></div>
            <p className="mt-3 text-sm text-ink-soft">Upload your paper feedback form. We read the questions, tick boxes, rating scales and blanks and turn them into an online form you can edit before it goes live. Fillable PDFs work too.</p>
            <ActionForm action={uploadPdf} className="mt-4 space-y-3" encType="multipart/form-data">
              <div><label htmlFor="pdf" className="label">PDF file <span className="font-normal text-ink-mute">(up to 5 MB)</span></label><input id="pdf" name="pdf" type="file" accept="application/pdf,.pdf" required className="field file:mr-3 file:rounded-md file:border-0 file:bg-forest-600 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white" /></div>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="offer" className="mt-0.5 h-4 w-4 accent-forest-700" /><span>Also offer the original PDF as a printable download on the feedback page</span></label>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="publishNow" className="mt-0.5 h-4 w-4 accent-forest-700" /><span>Publish straight away <span className="text-ink-mute">(otherwise it is saved as a draft for you to check first, which we recommend)</span></span></label>
              {s.draft && <p className="rounded-lg bg-clay-50 px-3 py-2 text-xs text-clay-900">You have an unpublished draft. Importing replaces it. The live form is not affected.</p>}
              <SubmitButton className="btn-primary" pendingText="Reading the PDF…"><FileUp className="h-4 w-4" aria-hidden /> Import PDF</SubmitButton>
            </ActionForm>
            <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium text-forest-700">Tips for the best result</summary>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
                <li>Save the PDF from Word or Google Docs rather than scanning paper. Scanned images contain no text to read.</li>
                <li>Number your questions and end them with a question mark or a colon.</li>
                <li>Use ☐ boxes for choices, a row of <em>1 2 3 4 5</em> or <em>Poor … Excellent</em> for ratings, and ____ for write-in answers.</li>
                <li>Use ALL CAPS titles for sections. They become the headings of each page.</li>
                <li>You can always fix wording, answer types and order in the editor.</li>
              </ul>
            </details>
          </article>

          <article className="card p-5">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-clay-50 text-clay-700"><PenLine className="h-5 w-5" aria-hidden /></span><h2 className="text-lg">Build it here</h2></div>
            <p className="mt-3 text-sm text-ink-soft">Prefer to write the questions yourself? Use the editor to add star ratings, multiple choice, yes/no, short and long answers and dates. See a live preview, save a draft and publish when you are ready.</p>
            <div className="mt-4"><Link href="/admin/forms/edit" className="btn-outline">{s.pub || s.draft ? "Open the editor" : "Start from scratch"}</Link></div>
            <p className="mt-4 text-xs text-ink-mute">Until a form is published, the website shows a friendly “Feedback form coming soon” message.</p>
          </article>
        </section>
      )}

      {s.source && (
        <section className="card p-5" aria-label="Uploaded PDF">
          <h2 className="font-sans text-sm font-semibold">Uploaded PDF</h2>
          <p className="mt-2 text-sm"><span className="font-medium">{s.source.fileName}</span> <span className="text-ink-mute">· {(s.source.sizeBytes / 1024).toFixed(0)} KB · {s.source.questionCount} question{s.source.questionCount === 1 ? "" : "s"} found · uploaded {fmtDate(s.source.createdAt, false)}{s.source.uploadedBy ? ` by ${s.source.uploadedBy}` : ""}</span></p>
          <div className="mt-3 flex flex-wrap items-start gap-2">
            <a href="/api/admin/form-source" className="btn-outline btn-sm"><Download className="h-3.5 w-3.5" aria-hidden /> Download</a>
            {canWrite && <>
              <ActionForm action={setOfferDownload}><input type="hidden" name="offer" value={s.source.offerDownload ? "0" : "1"} /><SubmitButton className="btn-outline btn-sm">{s.source.offerDownload ? "Stop offering it to visitors" : "Offer it to visitors as a printable copy"}</SubmitButton></ActionForm>
              <ConfirmAction action={removeSource} label={<><Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove</>} title="Remove the uploaded PDF?" description="Only the stored PDF is deleted. The online form and all responses stay as they are." confirmLabel="Remove" danger className="btn-outline btn-sm !border-red-300 !text-red-800" />
            </>}
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-xs text-ink-mute"><Clock className="h-3.5 w-3.5" aria-hidden /> {s.source.offerDownload ? "Visitors currently see a “Download printable PDF” link on the feedback page." : "Visitors cannot see this PDF."}</p>
        </section>
      )}
    </div>
  );
}
