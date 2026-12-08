import { Sparkles } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai";
import { FOCUS_LABELS, MIN_FOR_RANGE_SUMMARY, recentSummaries } from "@/lib/summaries";
import { fmtDate } from "@/lib/utils";
import { listFormsLite } from "@/lib/forms/server";
import { ActionForm, SubmitButton } from "@/components/admin/ui";
import { generateRangeSummary } from "./actions";

export const metadata = { title: "AI summaries" };

export default async function Summaries() {
  const me = await requireAdmin();
  const [list, formList] = await Promise.all([recentSummaries(), listFormsLite()]);
  const titles = new Map(formList.map((x) => [x.id, x.title]));
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl">AI summaries</h1><p className="text-sm text-ink-mute">Summaries are written from your real responses. Names and contact details are never sent to the AI.</p></div>
      {me.canWrite && (
        <section className="card p-5" aria-label="Create a summary">
          <h2 className="font-sans text-sm font-semibold">Create a summary</h2>
          {!aiConfigured() && <p className="mt-2 rounded-lg bg-clay-50 px-3 py-2 text-sm text-clay-800">AI is not configured yet. Add <code>GROQ_API_KEY</code> in your server environment to enable summaries.</p>}
          <ActionForm action={generateRangeSummary} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2 lg:col-span-4"><label htmlFor="form" className="label !mb-1 text-xs">Feedback form</label><select id="form" name="form" className="field max-w-md" defaultValue=""><option value="">All forms combined</option>{formList.map((x) => <option key={x.id} value={x.id}>{x.archived ? `${x.title} (archived)` : x.title}</option>)}</select><p className="hint">Summarise one form on its own for the clearest result.</p></div>
            <div><label htmlFor="focus" className="label !mb-1 text-xs">Focus</label><select id="focus" name="focus" className="field">{Object.entries(FOCUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            <div><label htmlFor="from" className="label !mb-1 text-xs">From</label><input id="from" name="from" type="date" className="field" /></div>
            <div><label htmlFor="to" className="label !mb-1 text-xs">To</label><input id="to" name="to" type="date" className="field" /></div>
            <div className="sm:col-span-2 lg:col-span-4"><SubmitButton className="btn-primary" pendingText="Analysing responses…"><Sparkles className="h-4 w-4" /> Generate summary</SubmitButton><p className="hint">Uses up to the 80 most recent matching responses. Needs at least {MIN_FOR_RANGE_SUMMARY}.</p></div>
          </ActionForm>
        </section>
      )}
      <section aria-label="Saved summaries" className="space-y-4">
        {list.length === 0 && <div className="card p-10 text-center text-sm text-ink-mute">No summaries yet.</div>}
        {list.map((s) => (
          <article key={s.id} className="card p-5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-clay-700">AI-generated · not the respondents&apos; words</p>
            <h2 className="mt-1 font-sans text-sm font-semibold">{FOCUS_LABELS[(s.focus ?? "general") as keyof typeof FOCUS_LABELS] ?? "Summary"} · {s.formId ? titles.get(s.formId) ?? "deleted form" : "all forms"}</h2>
            <p className="text-xs text-ink-mute">{s.dateFrom || s.dateTo ? `${s.dateFrom ?? "start"} to ${s.dateTo ?? "today"}` : "All dates"} · {s.responseCount} responses analysed · created {fmtDate(s.createdAt)} · {s.model}</p>
            <div className="mt-3 whitespace-pre-line rounded-xl border border-dashed border-clay-300 bg-clay-50/40 p-4 text-sm">{s.content}</div>
          </article>
        ))}
      </section>
    </div>
  );
}
