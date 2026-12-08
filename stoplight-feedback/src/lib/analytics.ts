import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { round1 } from "@/lib/utils";
import { monthRange } from "@/lib/periods";
import { summariseQuestions, type AnswerRow } from "@/lib/forms/stats";

export type Grain = "day" | "week" | "month";
/** form: a form id, or empty for all forms combined. month: YYYY-MM, a shortcut for that whole month. */
export type Filters = { from?: string; to?: string; topic?: string; grain?: Grain; form?: string; month?: string };

const offsetH = () => Number(process.env.BUSINESS_UTC_OFFSET_HOURS ?? 3) || 0;
const OFF = () => offsetH() * 3600;
const isDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
/** Start of a business-local day as a unix timestamp. */
export const dayStart = (s: string) => Math.floor(Date.parse(`${s}T00:00:00Z`) / 1000) - OFF();

export function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) || undefined;
  const grain = one("grain");
  const month = monthRange(one("month"));
  const form = one("form");
  return {
    from: month ? month.from : isDate(one("from")) ? one("from") : undefined, to: month ? month.to : isDate(one("to")) ? one("to") : undefined,
    month: month ? one("month") : undefined,
    topic: one("topic")?.slice(0, 40),
    form: form && form !== "all" && /^[\w-]{1,64}$/.test(form) ? form : undefined,
    grain: grain === "week" || grain === "month" ? grain : "day",
  };
}

function where(f: Filters, withForm = true): SQL {
  const parts: SQL[] = [sql`1=1`];
  if (withForm && f.form) parts.push(sql`f.form_id = ${f.form}`);
  if (f.from) parts.push(sql`f.created_at >= ${dayStart(f.from)}`);
  if (f.to) parts.push(sql`f.created_at < ${dayStart(f.to) + 86400}`);
  if (f.topic) parts.push(sql`exists (select 1 from feedback_tags t where t.feedback_id = f.id and t.tag = ${f.topic})`);
  return sql.join(parts, sql` and `);
}
const num = (v: unknown) => (v == null ? 0 : Number(v));

export async function getAnalytics(f: Filters) {
  const w = where(f);
  const formOnly = f.form ? sql`f.form_id = ${f.form}` : sql`1=1`;
  const grain = f.grain ?? "day";
  const bucket = grain === "month" ? sql`strftime('%Y-%m', f.created_at + ${OFF()}, 'unixepoch')`
    : grain === "week" ? sql`date(f.created_at + ${OFF()}, 'unixepoch', 'weekday 0', '-6 days')`
    : sql`strftime('%Y-%m-%d', f.created_at + ${OFF()}, 'unixepoch')`;

  const [totals, dist, series, topics, queue, recent] = await Promise.all([
    db.all<{ n: number; rated: number; avg: number | null; pos: number; neu: number; neg: number; low: number }>(sql`
      select count(*) n, sum(f.overall_rating is not null) rated, avg(f.overall_rating) avg,
        sum(f.sentiment = 'positive') pos, sum(f.sentiment = 'neutral') neu, sum(f.sentiment = 'negative') neg,
        sum(f.overall_rating < 3) low from feedback f where ${w}`),
    db.all<{ r: number; n: number }>(sql`select cast(round(f.overall_rating) as integer) r, count(*) n from feedback f where ${w} and f.overall_rating is not null group by r order by r`),
    db.all<{ b: string; n: number; avg: number | null }>(sql`select ${bucket} b, count(*) n, avg(f.overall_rating) avg from feedback f where ${w} group by b order by b`),
    db.all<{ tag: string; n: number }>(sql`select t.tag, count(*) n from feedback_tags t join feedback f on f.id = t.feedback_id where ${w} group by t.tag order by n desc, t.tag limit 10`),
    db.all<{ unreviewed: number; open: number }>(sql`select sum(f.review_status = 'unreviewed') unreviewed, sum(f.resolution = 'open') open from feedback f where ${formOnly}`),
    db.all<{ id: string; ref: string; name: string | null; overall: number | null; created: number; reviewed: string; resolution: string; form: string | null }>(sql`
      select f.id, f.ref, f.name, f.overall_rating overall, f.created_at created, f.review_status reviewed, f.resolution, fm.title form
      from feedback f left join forms fm on fm.id = f.form_id where ${formOnly} order by f.created_at desc limit 8`),
  ]);
  const t = totals[0] ?? { n: 0, rated: 0, avg: null, pos: 0, neu: 0, neg: 0, low: 0 };
  return {
    total: num(t.n), rated: num(t.rated), avg: round1(t.avg), low: num(t.low),
    sentiment: { positive: num(t.pos), neutral: num(t.neu), negative: num(t.neg) },
    distribution: [1, 2, 3, 4, 5].map((r) => ({ rating: r, count: num(dist.find((d) => d.r === r)?.n) })),
    series: series.map((s) => ({ label: s.b, count: num(s.n), avg: round1(s.avg) })),
    topics: topics.map((x) => ({ topic: x.tag, count: num(x.n) })),
    unreviewed: num(queue[0]?.unreviewed), openIssues: num(queue[0]?.open),
    recent: recent.map((r) => ({ ...r, created: new Date(num(r.created) * 1000) })),
    grain,
  };
}
export type Analytics = Awaited<ReturnType<typeof getAnalytics>>;

/** Responses in the last 7 days for the chosen form (or all forms). */
export async function getWeekCount(form?: string) {
  const since = Math.floor(Date.now() / 1000) - 7 * 86400;
  const rows = await db.all<{ n: number }>(sql`select count(*) n from feedback f where f.created_at >= ${since} ${form ? sql`and f.form_id = ${form}` : sql``}`);
  return num(rows[0]?.n);
}

/** For one form: how many people answered each question and how the answers were spread, within the chosen period. */
export async function getQuestionStats(f: Filters) {
  const rows = await db.all<{ questionKey: string; type: AnswerRow["type"]; label: string; position: number; config: string | null; valueNumber: number | null; valueJson: string | null }>(sql`
    select a.question_key questionKey, a.type type, a.label label, a.position position, a.config config, a.value_number valueNumber,
      case when a.type in ('short_text', 'long_text', 'date') then (case when a.value_json is null then null else '1' end) else a.value_json end valueJson
    from feedback_answers a join feedback f on f.id = a.feedback_id where ${where(f)} order by f.created_at asc limit 60000`);
  return summariseQuestions(rows);
}

/** One line per form for the chosen period: lets the team compare schools, conferences and so on side by side. */
export async function getFormComparison(f: Filters) {
  const rows = await db.all<{ id: string; n: number; avg: number | null; last: number | null; unreviewed: number | null; low: number | null }>(sql`
    select f.form_id id, count(*) n, avg(f.overall_rating) avg, max(f.created_at) last, sum(f.review_status = 'unreviewed') unreviewed, sum(f.overall_rating < 3) low
    from feedback f where ${where(f, false)} and f.form_id is not null group by f.form_id`);
  return rows.map((r) => ({ id: r.id, responses: num(r.n), avg: round1(r.avg), last: r.last ? new Date(num(r.last) * 1000) : null, unreviewed: num(r.unreviewed), low: num(r.low) }));
}
export const MIN_SAMPLE = 5;
