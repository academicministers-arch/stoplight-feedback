import Link from "next/link";
import { AlertTriangle, ArrowUpRight, BarChart3, Clock, Download, ExternalLink, Inbox, MessageSquare, PenLine, Star, TrendingUp } from "lucide-react";
import { getAnalytics, getFormComparison, getQuestionStats, getWeekCount, MIN_SAMPLE, parseFilters } from "@/lib/analytics";
import { requireAdmin } from "@/lib/auth";
import { formPath, formStatus, getFormById, listFormsLite } from "@/lib/forms/server";
import { periodPresets } from "@/lib/periods";
import { fmtDate } from "@/lib/utils";
import { GrainTabs, Panel, RatingPie, SentimentPie, Spark, TopicsBar, TrendLine, VolumeBar } from "@/components/admin/Charts";
import { FormPicker } from "@/components/admin/FormPicker";
import { PrintButton } from "@/components/admin/PrintButton";
import { QuestionStats } from "@/components/admin/QuestionStats";

export const metadata = { title: "Overview" };
type SP = Promise<Record<string, string | string[] | undefined>>;

function Stat({ label, value, sub, icon: Icon, tone = "green", href, low, spark, sparkId }: { label: string; value: React.ReactNode; sub?: string; icon: React.ElementType; tone?: "green" | "orange" | "red"; href?: string; low?: boolean; spark?: number[]; sparkId?: string }) {
  const color = { green: "var(--c-green)", orange: "var(--c-orange)", red: "var(--c-red)" }[tone];
  const body = (
    <div className="card group flex h-full flex-col gap-3 p-5 transition hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink-mute">{label}</p>
          <p className="mt-1.5 text-3xl font-bold tabular-nums text-forest-900">{value}</p>
        </div>
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: color }}><Icon className="h-5 w-5" aria-hidden /></span>
      </div>
      {spark && sparkId && <div className="h-12" aria-hidden><Spark values={spark} color={color} id={sparkId} /></div>}
      <p className="mt-auto flex items-center gap-1.5 text-xs text-ink-mute">
        <span>{sub}</span>
        {low && <span className="rounded-full bg-sand-100 px-2 py-0.5 font-semibold text-ink-soft">early data</span>}
        {href && <span className="ml-auto grid h-6 w-6 place-items-center rounded-md bg-sand-100 text-forest-700 transition group-hover:bg-forest-100" aria-hidden><ArrowUpRight className="h-3.5 w-3.5" /></span>}
      </p>
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

export default async function Overview({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const parsed = parseFilters(sp);
  const [lite, chosen] = await Promise.all([listFormsLite(), parsed.form ? getFormById(parsed.form) : Promise.resolve(null)]);
  const f = { ...parsed, form: chosen?.id };   // an unknown form id falls back to "all forms"
  const [a, week, questions, comparison] = await Promise.all([
    getAnalytics(f),
    getWeekCount(f.form),
    f.form ? getQuestionStats(f) : Promise.resolve([]),
    !f.form && lite.length > 1 ? getFormComparison(f) : Promise.resolve([]),
  ]);

  const keep = (extra: Record<string, string | undefined> = {}) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ form: f.form, topic: f.topic, ...extra })) if (v) p.set(k, v);
    return p.toString();
  };
  const qs = keep({ from: f.from, to: f.to });
  const base = `/admin${qs ? `?${qs}` : ""}`;
  const low = a.total < MIN_SAMPLE;
  const lowRated = a.rated < MIN_SAMPLE;
  const presets = periodPresets(Date.now(), Number(process.env.BUSINESS_UTC_OFFSET_HOURS ?? 3) || 0);
  const periodLabel = f.month ? new Date(`${f.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : f.from || f.to ? `${f.from ?? "the start"} to ${f.to ?? "today"}` : "All time";
  const status = chosen ? formStatus(chosen) : null;
  const filtered = !!(f.from || f.to || f.topic);
  const exportQs = new URLSearchParams(Object.entries({ form: f.form, from: f.from, to: f.to, topic: f.topic }).filter(([, v]) => v) as [string, string][]).toString();
  const title = chosen ? chosen.title : "Overview";
  const listQs = f.form ? `?form=${f.form}` : "";

  return (
    <div className="space-y-6">
      <div className="print-only mb-2 border-b border-sand-300 pb-3">
        <p className="text-xs uppercase tracking-widest text-ink-mute">The Stoplight Approach · Feedback report</p>
        <h1 className="text-2xl">{chosen ? chosen.title : "All feedback forms combined"}</h1>
        <p className="text-sm text-ink-soft">{chosen?.audience ? `${chosen.audience} · ` : ""}Period: {periodLabel} · {a.total} response{a.total === 1 ? "" : "s"} · Created {fmtDate(new Date())}</p>
      </div>

      <div className="no-print flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1>{title}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-mute">
            {chosen ? <>{chosen.audience ?? "Feedback form"}{status && <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${status === "live" ? "bg-forest-50 text-forest-800" : status === "archived" ? "bg-sand-100 text-ink-soft" : "bg-clay-50 text-clay-900"}`}>{status === "live" ? "Live" : status === "archived" ? "Archived" : status === "offline" ? "Offline" : "Not published"}</span>}</> : lite.length > 1 ? `Combined figures from all ${lite.length} forms. Pick one form below to analyse it on its own.` : "Live figures from the feedback people have sent."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {chosen && <Link href={`/admin/forms/${chosen.id}`} className="btn-outline btn-sm"><PenLine className="h-3.5 w-3.5" aria-hidden /> Manage form</Link>}
          {chosen && <Link href={formPath(chosen)} target="_blank" className="btn-outline btn-sm"><ExternalLink className="h-3.5 w-3.5" aria-hidden /> Public page<span className="sr-only"> (opens in a new tab)</span></Link>}
          {me.canWrite && a.total > 0 && <a href={`/api/admin/export${exportQs ? `?${exportQs}` : ""}`} className="btn-outline btn-sm"><Download className="h-3.5 w-3.5" aria-hidden /> Export CSV</a>}
          <PrintButton />
          <Link href={`/admin/feedback${listQs}`} className="btn btn-primary"><MessageSquare className="h-4 w-4" aria-hidden />{chosen ? "Responses" : "All feedback"}</Link>
        </div>
      </div>

      <form method="get" className="no-print card flex flex-wrap items-end gap-3 p-4 sm:px-5" aria-label="Filters">
        {lite.length > 0 && <FormPicker forms={lite} value={f.form} />}
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Report periods">
          {presets.map((p) => {
            const on = p.from ? !f.month && f.from === p.from && f.to === p.to : !f.from && !f.to;
            const href = `/admin${keep(p.from ? { from: p.from, to: p.to } : {}) ? `?${keep(p.from ? { from: p.from, to: p.to } : {})}` : ""}`;
            return <Link key={p.key} href={href} aria-current={on} className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${on ? "bg-forest-700 text-white shadow-sm" : "bg-white text-ink-soft ring-1 ring-sand-300 hover:bg-sand-100"}`}>{p.label}</Link>;
          })}
        </div>
        <div><label htmlFor="month" className="label !mb-1 text-xs">A month</label><input id="month" name="month" type="month" defaultValue={f.month} className="field !py-2" /></div>
        <div><label htmlFor="from" className="label !mb-1 text-xs">From</label><input id="from" name="from" type="date" defaultValue={f.month ? "" : f.from} className="field !py-2" /></div>
        <div><label htmlFor="to" className="label !mb-1 text-xs">To</label><input id="to" name="to" type="date" defaultValue={f.month ? "" : f.to} className="field !py-2" /></div>
        {f.form && <input type="hidden" name="form" value={f.form} />}
        <input type="hidden" name="grain" value={f.grain} />
        <button className="btn btn-primary btn-sm">Apply</button>
        {(filtered || f.form) && <Link href="/admin" className="btn-outline btn-sm">Clear</Link>}
      </form>

      {a.total === 0 ? (
        <div className="card flex flex-col items-center p-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-xl bg-sand-100"><Inbox className="h-6 w-6 text-forest-600" aria-hidden /></span>
          <h2 className="mt-3 text-lg">No feedback to show yet</h2>
          <p className="mt-1 max-w-md text-sm text-ink-soft">{filtered ? "Nothing matches this period. Try a wider date range." : chosen ? "When people fill in this form, their responses will appear here." : "When people send feedback through the website, their responses will appear here."}</p>
        </div>
      ) : low && (
        <p className="flex items-start gap-2 rounded-lg bg-sand-100 px-4 py-3 text-sm text-ink-soft"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-clay-600" aria-hidden />Only {a.total} response{a.total === 1 ? "" : "s"} match these filters. Percentages and averages from so few responses can be misleading, so treat them as early indications.</p>
      )}

      {comparison.length > 0 && (
        <section className="card overflow-hidden" aria-label="Compare forms">
          <div className="flex items-center justify-between border-b border-sand-200 px-5 py-3.5"><h2 className="flex items-center gap-2 text-[15px] font-semibold text-forest-900"><BarChart3 className="h-4 w-4" aria-hidden /> Compare forms</h2><span className="text-xs text-ink-mute">{periodLabel}</span></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <caption className="sr-only">Responses and average rating per form</caption>
              <thead className="bg-sand-100 text-xs uppercase tracking-wide text-ink-mute"><tr><th className="px-4 py-3 font-semibold">Form</th><th className="px-4 py-3 font-semibold">Responses</th><th className="px-4 py-3 font-semibold">Average</th><th className="px-4 py-3 font-semibold">Low rated</th><th className="px-4 py-3 font-semibold">To review</th><th className="px-4 py-3 font-semibold">Last response</th></tr></thead>
              <tbody className="divide-y divide-sand-200">
                {lite.map((fm) => {
                  const c = comparison.find((x) => x.id === fm.id);
                  if (!c && fm.archived) return null;
                  return (
                    <tr key={fm.id} className="hover:bg-sand-50">
                      <td className="px-4 py-3"><Link href={`/admin?${keep({ form: fm.id, from: f.from, to: f.to })}`} className="font-medium text-forest-700 hover:underline">{fm.title}</Link>{fm.audience && <span className="ml-2 text-xs text-ink-mute">{fm.audience}</span>}{fm.archived && <span className="ml-2 rounded-full bg-sand-100 px-2 py-0.5 text-[11px] text-ink-soft">Archived</span>}</td>
                      <td className="px-4 py-3 tabular-nums">{c?.responses ?? 0}</td>
                      <td className="px-4 py-3 tabular-nums">{c?.avg != null ? `${c.avg} / 5` : "—"}</td>
                      <td className="px-4 py-3 tabular-nums">{c?.low ? <span className="font-semibold text-stop-700">{c.low}</span> : 0}</td>
                      <td className="px-4 py-3 tabular-nums">{c?.unreviewed ?? 0}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-ink-soft">{c?.last ? fmtDate(c.last) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Total responses" value={a.total} sub={`in ${periodLabel.toLowerCase()}`} icon={MessageSquare} tone="green" spark={a.series.map((d) => d.count)} sparkId="spTotal" />
        <Stat label="Last 7 days" value={week} sub="new responses" icon={TrendingUp} tone="orange" />
        <Stat label="Average rating" value={a.avg !== null ? `${a.avg} / 5` : "—"} sub={a.rated ? `from ${a.rated} rated response${a.rated === 1 ? "" : "s"}` : "no ratings yet"} icon={Star} tone="green" low={a.rated > 0 && lowRated} />
        <Stat label="Unreviewed" value={a.unreviewed} sub={a.openIssues ? `${a.openIssues} follow-up${a.openIssues === 1 ? "" : "s"} open` : "all time · needs a look"} icon={Clock} tone={a.unreviewed ? "red" : "green"} href={`/admin/feedback?status=unreviewed${f.form ? `&form=${f.form}` : ""}`} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Response volume" subtitle={`Responses per ${a.grain}`} action={<span className="no-print"><GrainTabs grain={a.grain} base={base} /></span>}><VolumeBar data={a.series} /></Panel>
        {a.rated > 0 ? <Panel title="Rating trend" subtitle={`Average rating per ${a.grain}`}><TrendLine data={a.series} grain={a.grain} /></Panel> : <Panel title="Topics raised" subtitle="Most mentioned themes"><TopicsBar data={a.topics} /></Panel>}
      </div>

      {a.rated > 0 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Panel title="Ratings" subtitle="Overall rating, 1 to 5 stars"><RatingPie data={a.distribution} /></Panel>
          <Panel title="Sentiment" subtitle="Positive is 4 or more, negative below 3"><SentimentPie data={a.sentiment} /></Panel>
          <Panel title="Topics raised" subtitle="Most mentioned themes"><TopicsBar data={a.topics} /></Panel>
        </div>
      )}

      {chosen && (
        <section className="card p-5" aria-label="Question by question">
          <div className="mb-4"><h2 className="text-[15px] font-semibold text-forest-900">Question by question</h2><p className="text-xs text-ink-mute">How people answered each question on this form, {periodLabel.toLowerCase()}. If the form was edited, answers to the same question are combined.</p></div>
          <QuestionStats stats={questions} total={a.total} />
        </section>
      )}

      <section className="no-print card" aria-label="Recent responses">
        <div className="flex items-center justify-between border-b border-sand-200 px-5 py-3.5"><h2 className="text-[15px] font-semibold text-forest-900">Recent responses</h2><Link href={`/admin/feedback${listQs}`} className="rounded-lg bg-forest-100 px-3 py-1.5 text-xs font-semibold text-forest-700 hover:bg-forest-200">View all</Link></div>
        {a.recent.length === 0 ? <p className="p-6 text-sm text-ink-mute">No responses yet.</p> : (
          <ul className="divide-y divide-sand-200">
            {a.recent.map((r) => (
              <li key={r.id}><Link href={`/admin/feedback/${r.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-6 py-3.5 text-sm hover:bg-sand-50">
                <span className="font-mono text-xs text-ink-mute">{r.ref}</span>
                <span className="font-medium">{r.name ?? "Anonymous"}</span>
                {!f.form && r.form && <span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs text-ink-soft">{r.form}</span>}
                {r.reviewed === "unreviewed" && <span className="rounded-full bg-clay-50 px-2 py-0.5 text-xs font-medium text-clay-800">Unreviewed</span>}
                {r.resolution === "open" && <span className="rounded-full bg-sand-100 px-2 py-0.5 text-xs font-medium text-ink-soft">Follow-up open</span>}
                <span className="ml-auto text-xs text-ink-mute">{fmtDate(r.created)}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
