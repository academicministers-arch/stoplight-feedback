import Link from "next/link";
import { BarChart3, FileUp, Inbox, PenLine, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { formPath, listFormsWithStats, type FormStatus } from "@/lib/forms/server";
import { AUDIENCES } from "@/lib/forms/slug";
import { fmtDate } from "@/lib/utils";
import { ActionForm, SubmitButton } from "@/components/admin/ui";
import { CopyLink } from "@/components/admin/CopyLink";
import { createFormAction } from "./actions";
import { UploadPdfForm } from "./UploadPdfForm";

export const metadata = { title: "Feedback forms" };

const BADGE: Record<FormStatus, { label: string; cls: string }> = {
  live: { label: "Live", cls: "bg-forest-50 text-forest-800 ring-forest-200" },
  offline: { label: "Offline", cls: "bg-clay-50 text-clay-900 ring-clay-200" },
  "coming-soon": { label: "Not published", cls: "bg-stop-50 text-stop-700 ring-stop-100" },
  archived: { label: "Archived", cls: "bg-sand-100 text-ink-soft ring-sand-300" },
};

export default async function FormsIndex() {
  const me = await requireAdmin();
  const list = await listFormsWithStats();
  const active = list.filter((x) => x.status !== "archived");
  const archived = list.filter((x) => x.status === "archived");
  const live = list.filter((x) => x.status === "live").length;

  const Card = ({ x }: { x: (typeof list)[number] }) => (
    <li className="card flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-mute">{x.form.audience ?? "Feedback form"}</p>
          <h3 className="text-lg font-semibold leading-snug text-forest-900"><Link href={`/admin/forms/${x.form.id}`} className="hover:underline">{x.form.title}</Link></h3>
          {x.form.description && <p className="text-xs text-ink-mute">{x.form.description}</p>}
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ${BADGE[x.status].cls}`}>{BADGE[x.status].label}</span>
      </div>
      <dl className="grid grid-cols-3 gap-2 text-sm">
        <div><dt className="text-xs text-ink-mute">Responses</dt><dd className="text-xl font-bold tabular-nums text-forest-900">{x.responses}</dd></div>
        <div><dt className="text-xs text-ink-mute">Average</dt><dd className="text-xl font-bold tabular-nums text-forest-900">{x.avg !== null ? `${x.avg}` : "—"}<span className="text-xs font-normal text-ink-mute">{x.avg !== null ? " / 5" : ""}</span></dd></div>
        <div><dt className="text-xs text-ink-mute">To review</dt><dd className={`text-xl font-bold tabular-nums ${x.unreviewed ? "text-clay-700" : "text-forest-900"}`}>{x.unreviewed}</dd></div>
      </dl>
      <p className="text-xs text-ink-mute">{x.last ? `Last response ${fmtDate(x.last)}` : "No responses yet"} · <code className="font-mono">{formPath(x.form)}</code></p>
      <div className="mt-auto flex flex-wrap gap-2">
        <Link href={`/admin?form=${x.form.id}`} className="btn-primary btn-sm"><BarChart3 className="h-3.5 w-3.5" aria-hidden /> Analytics</Link>
        <Link href={`/admin/forms/${x.form.id}`} className="btn-outline btn-sm"><PenLine className="h-3.5 w-3.5" aria-hidden /> Manage</Link>
        {x.status === "live" && <CopyLink path={formPath(x.form)} />}
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl">Feedback forms</h1>
        <p className="text-sm text-ink-mute">Run as many forms as you need at the same time, for example one per school, conference, camp or organisation. Each form has its own link and its own analytics. {list.length ? `${live} live, ${list.length - live - archived.length} not live, ${archived.length} archived.` : ""}</p>
      </div>

      {me.canWrite && (
        <section className="grid gap-4 lg:grid-cols-2" aria-label="Create a form">
          <article className="card p-5">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-clay-50 text-clay-700"><Plus className="h-5 w-5" aria-hidden /></span><h2 className="text-lg">New form</h2></div>
            <p className="mt-3 text-sm text-ink-soft">Name the form, then add its questions in the editor.</p>
            <ActionForm action={createFormAction} className="mt-4 space-y-3">
              <div><label htmlFor="n-title" className="label">Name</label><input id="n-title" name="title" required minLength={3} maxLength={120} placeholder="e.g. Stoplight School, Term 1" className="field" /></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label htmlFor="n-aud" className="label">Who is it for?</label><select id="n-aud" name="audience" defaultValue="" className="field"><option value="">Not set</option>{AUDIENCES.map((a) => <option key={a}>{a}</option>)}</select></div>
                <div><label htmlFor="n-desc" className="label">Private note <span className="font-normal text-ink-mute">(optional)</span></label><input id="n-desc" name="description" maxLength={300} placeholder="Only the team sees this" className="field" /></div>
              </div>
              <SubmitButton className="btn-primary" pendingText="Creating…"><Plus className="h-4 w-4" aria-hidden /> Create form</SubmitButton>
            </ActionForm>
          </article>
          <article className="card p-5">
            <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-50 text-forest-700"><FileUp className="h-5 w-5" aria-hidden /></span><h2 className="text-lg">New form from a PDF</h2></div>
            <p className="mt-3 text-sm text-ink-soft">Upload a paper feedback form and we turn it into a new online form, saved as a draft for you to check.</p>
            <UploadPdfForm />
          </article>
        </section>
      )}

      {list.length === 0 ? (
        <div className="card flex flex-col items-center p-12 text-center"><Inbox className="h-10 w-10 text-sand-300" aria-hidden /><h2 className="mt-3 text-lg">No forms yet</h2><p className="mt-1 max-w-md text-sm text-ink-soft">Create your first form above. Until one is published, the website says “Feedback form coming soon”.</p></div>
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{active.map((x) => <Card key={x.form.id} x={x} />)}</ul>
          {archived.length > 0 && (
            <details className="group">
              <summary className="cursor-pointer text-sm font-semibold text-ink-soft hover:text-ink">Archived forms ({archived.length})</summary>
              <ul className="mt-3 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{archived.map((x) => <Card key={x.form.id} x={x} />)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
