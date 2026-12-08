import Link from "next/link";
import { and, count, desc, eq } from "drizzle-orm";
import { CheckCircle2, Download, FileText, Search } from "lucide-react";
import { db } from "@/lib/db/client";
import { feedback } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { feedbackConditions } from "@/lib/feedback-query";
import { listFormsLite } from "@/lib/forms/server";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Reviewed responses" };
const PER_PAGE = 50;
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function ReviewedResponses({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const raw = await searchParams;
  const one = (k: string) => (Array.isArray(raw[k]) ? raw[k]![0] : (raw[k] as string | undefined)) || undefined;
  const q = one("q");
  const form = one("form");
  const page = Math.max(1, Number(one("page")) || 1);
  // Only responses that have been marked as reviewed, optionally narrowed by the search box.
  const where = and(eq(feedback.reviewStatus, "reviewed"), feedbackConditions({ q, form }, me.canSeeContact));
  const [[{ n }], rows, formList] = await Promise.all([
    db.select({ n: count() }).from(feedback).where(where),
    db.select().from(feedback).where(where).orderBy(desc(feedback.reviewedAt), desc(feedback.createdAt)).limit(PER_PAGE).offset((page - 1) * PER_PAGE),
    listFormsLite(),
  ]);
  const titles = new Map(formList.map((x) => [x.id, x.title]));
  const pages = Math.max(1, Math.ceil(n / PER_PAGE));
  const href = (p: number) => `/admin/reviewed?${new URLSearchParams({ ...(q ? { q } : {}), ...(form ? { form } : {}), page: String(p) }).toString()}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl">Reviewed responses</h1>
          <p className="text-sm text-ink-mute">{n} reviewed response{n === 1 ? "" : "s"}{q ? " match your search" : " in total"}. Each one can be downloaded as a PDF.</p>
        </div>
        {me.canWrite && <a href={`/api/admin/export?status=reviewed${q ? `&q=${encodeURIComponent(q)}` : ""}${form ? `&form=${encodeURIComponent(form)}` : ""}`} className="btn-outline btn-sm"><Download className="h-3.5 w-3.5" aria-hidden /> Export list (CSV)</a>}
      </div>

      <form method="get" className="card flex flex-wrap items-end gap-3 p-4" aria-label="Search reviewed responses">
        <div className="min-w-[14rem] flex-1">
          <label htmlFor="q" className="label !mb-1 text-xs">Search {me.canSeeContact ? "name, phone, email or reference" : "name or reference"}</label>
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-ink-mute" aria-hidden /><input id="q" name="q" defaultValue={q} className="field !pl-9" /></div>
        </div>
        <div className="min-w-[12rem]"><label htmlFor="form" className="label !mb-1 text-xs">Feedback form</label><select id="form" name="form" defaultValue={form ?? ""} className="field"><option value="">All forms</option>{formList.map((x) => <option key={x.id} value={x.id}>{x.archived ? `${x.title} (archived)` : x.title}</option>)}</select></div>
        <button className="btn-primary btn-sm">Search</button>
        {(q || form) && <Link href="/admin/reviewed" className="btn-outline btn-sm">Clear</Link>}
      </form>

      {rows.length === 0 ? (
        <div className="card flex flex-col items-center p-12 text-center">
          <CheckCircle2 className="h-10 w-10 text-sand-300" aria-hidden />
          <h2 className="mt-3 text-lg">{q ? "No reviewed responses match your search" : "No reviewed responses yet"}</h2>
          <p className="mt-1 max-w-md text-sm text-ink-soft">{q ? "Try a different name or reference." : "Open a response and choose “Mark as reviewed”. It will then appear in this list."}</p>
          <Link href="/admin/feedback?status=unreviewed" className="btn-outline btn-sm mt-4">See unreviewed responses</Link>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[62rem] text-left text-sm">
              <caption className="sr-only">Reviewed responses</caption>
              <thead className="bg-sand-100 text-xs uppercase tracking-wide text-ink-mute">
                <tr>
                  <th className="px-4 py-3 font-semibold">Reference</th>
                  <th className="px-4 py-3 font-semibold">Form</th>
                  <th className="px-4 py-3 font-semibold">Guest</th>
                  {me.canSeeContact && <th className="px-4 py-3 font-semibold">Email</th>}
                  {me.canSeeContact && <th className="px-4 py-3 font-semibold">Phone</th>}
                  <th className="px-4 py-3 font-semibold">Submitted</th>
                  <th className="px-4 py-3 font-semibold">Reviewed</th>
                  <th className="px-4 py-3 font-semibold">Follow-up</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-sand-50">
                    <td className="px-4 py-3"><Link href={`/admin/feedback/${r.id}`} className="font-mono text-xs font-semibold text-forest-700 hover:underline">{r.ref}</Link></td>
                    <td className="px-4 py-3 text-ink-soft">{r.formId ? titles.get(r.formId) ?? "Deleted form" : "—"}</td>
                    <td className="px-4 py-3">{r.name ?? <span className="text-ink-mute">Anonymous</span>}</td>
                    {me.canSeeContact && <td className="px-4 py-3 text-ink-soft">{r.email ?? "—"}</td>}
                    {me.canSeeContact && <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{r.phone ?? "—"}</td>}
                    <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{fmtDate(r.createdAt)}</td>
                    <td className="px-4 py-3 text-ink-soft"><span className="whitespace-nowrap">{fmtDate(r.reviewedAt)}</span>{r.reviewedBy && <span className="block text-xs text-ink-mute">by {r.reviewedBy}</span>}</td>
                    <td className="px-4 py-3">{r.resolution === "open" ? <span className="rounded-full bg-clay-50 px-2 py-0.5 text-xs font-medium text-clay-800">Open</span> : r.resolution === "resolved" ? <span className="rounded-full bg-forest-50 px-2 py-0.5 text-xs font-medium text-forest-800">Resolved</span> : <span className="text-ink-mute">—</span>}</td>
                    <td className="px-4 py-3"><div className="flex justify-end gap-2">
                      <Link href={`/admin/feedback/${r.id}`} className="btn-outline btn-sm">View</Link>
                      <a href={`/api/admin/feedback/${r.id}/pdf`} className="btn-primary btn-sm" aria-label={`Download PDF for ${r.ref}`}><FileText className="h-3.5 w-3.5" aria-hidden /> PDF</a>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <nav className="flex items-center justify-between border-t border-sand-200 px-4 py-3 text-sm" aria-label="Pagination">
            <span className="text-ink-mute">Page {page} of {pages}</span>
            <div className="flex gap-2">
              {page > 1 ? <Link href={href(page - 1)} className="btn-outline btn-sm">Previous</Link> : <span className="btn-outline btn-sm opacity-40">Previous</span>}
              {page < pages ? <Link href={href(page + 1)} className="btn-outline btn-sm">Next</Link> : <span className="btn-outline btn-sm opacity-40">Next</span>}
            </div>
          </nav>
        </div>
      )}
    </div>
  );
}
