import type { QuestionStat } from "@/lib/forms/stats";

const BAR = ["#e11d48", "#f97316", "#f5b400", "#84cc16", "#00854f"];

/** How each question was answered: averages and bars for ratings, choices and yes/no. Plain CSS, so it also prints well. */
export function QuestionStats({ stats, total }: { stats: QuestionStat[]; total: number }) {
  if (!stats.length) return <p className="rounded-lg border border-dashed border-sand-300 bg-sand-50 p-6 text-center text-sm text-ink-mute">No answers yet for this period.</p>;
  return (
    <ol className="space-y-4">
      {stats.map((q, i) => (
        <li key={`${q.key}-${q.type}`} className="break-inside-avoid rounded-xl border border-sand-200 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <p className="font-medium text-forest-900"><span className="mr-2 text-xs text-ink-mute">Q{i + 1}</span>{q.label}</p>
            <p className="shrink-0 text-xs text-ink-mute">{q.answered} of {total} answered{q.answered < total && total > 0 ? ` (${Math.round((q.answered / total) * 100)}%)` : ""}</p>
          </div>
          {q.avg !== null && <p className="mt-1 text-sm"><span className="text-2xl font-bold tabular-nums text-forest-900">{q.avg}</span><span className="text-ink-mute"> / {q.scaleMax} average</span></p>}
          {q.bars.length > 0 && (
            <ul className="mt-3 space-y-1.5" aria-label={`Answers to ${q.label}`}>
              {q.bars.map((b, n) => {
                const color = q.type === "star_rating" ? BAR[n] : q.type === "yes_no" ? (b.label === "Yes" ? "#00854f" : b.label === "No" ? "#e11d48" : "#f97316") : "#00854f";
                return (
                  <li key={b.label} className="grid grid-cols-[minmax(5rem,11rem)_1fr_4.5rem] items-center gap-3 text-xs">
                    <span className="truncate text-ink-soft" title={b.label}>{b.label}</span>
                    <span className="h-2.5 overflow-hidden rounded-full bg-sand-100"><span className="block h-full rounded-full" style={{ width: `${b.pct}%`, background: color }} /></span>
                    <span className="text-right tabular-nums text-ink-mute">{b.count} · {b.pct}%</span>
                  </li>
                );
              })}
            </ul>
          )}
          {q.bars.length === 0 && <p className="mt-1 text-xs text-ink-mute">Written answers are not charted. Read them under Feedback responses.</p>}
        </li>
      ))}
    </ol>
  );
}
