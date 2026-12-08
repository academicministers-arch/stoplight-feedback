import type { QuestionType } from "../db/schema";
import type { QConfig } from "./types";

/** One stored answer, exactly as it sits in feedback_answers (the question is a snapshot, so old and new versions mix safely). */
export type AnswerRow = { questionKey: string; type: QuestionType; label: string; position: number; config: string | null; valueNumber: number | null; valueJson: string | null };
export type Bar = { label: string; count: number; pct: number };
export type QuestionStat = {
  key: string; label: string; type: QuestionType; position: number;
  /** How many responses answered this question. */
  answered: number;
  /** Average on the question's own scale (stars: 1 to 5). Rating questions only. */
  avg: number | null; scaleMax: number | null;
  /** Breakdown of the answers: rating values, chosen options, or Yes/No. Empty for text and date questions. */
  bars: Bar[];
};

const json = <T,>(s: string | null | undefined, fb: T): T => { try { return s ? (JSON.parse(s) as T) : fb; } catch { return fb; } };
const TEXTY: QuestionType[] = ["short_text", "long_text", "date"];

/** Work out, for every question in a set of answers, how many people answered and how the answers were spread. */
export function summariseQuestions(rows: AnswerRow[]): QuestionStat[] {
  type Acc = { key: string; label: string; type: QuestionType; position: number; answered: number; sum: number; nums: number; scaleMax: number | null; order: string[]; counts: Map<string, number> };
  const acc = new Map<string, Acc>();
  for (const r of rows) {
    const id = `${r.questionKey}|${r.type}`;
    let a = acc.get(id);
    if (!a) { a = { key: r.questionKey, label: r.label, type: r.type, position: r.position, answered: 0, sum: 0, nums: 0, scaleMax: null, order: [], counts: new Map() }; acc.set(id, a); }
    a.label = r.label || a.label;          // rows arrive oldest first, so the newest wording wins
    a.position = Math.min(a.position, r.position);
    const cfg = json<QConfig>(r.config, {});
    const bump = (label: string) => { if (!a!.counts.has(label)) a!.order.push(label); a!.counts.set(label, (a!.counts.get(label) ?? 0) + 1); };

    if (TEXTY.includes(r.type)) { if (r.valueJson != null) a.answered++; continue; }
    if (r.type === "star_rating" || r.type === "numeric_rating") {
      if (typeof r.valueNumber !== "number") continue;
      a.answered++; a.sum += r.valueNumber; a.nums++;
      const max = r.type === "star_rating" ? 5 : cfg.max ?? 10;
      a.scaleMax = Math.max(a.scaleMax ?? 0, max);
      bump(String(r.valueNumber));
      continue;
    }
    const v = json<unknown>(r.valueJson, undefined);
    if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) continue;
    a.answered++;
    const labelOf = (val: string) => r.type === "yes_no" ? (val === "yes" ? "Yes" : val === "no" ? "No" : val) : (cfg.options ?? []).find((o) => o.value === val)?.label || val;
    for (const x of Array.isArray(v) ? v : [v]) if (typeof x === "string") bump(labelOf(x));
  }

  const out: QuestionStat[] = [];
  for (const a of acc.values()) {
    let labels = a.order;
    if (a.type === "star_rating") labels = ["1", "2", "3", "4", "5"];
    else if (a.type === "numeric_rating") { const hi = a.scaleMax ?? 10; labels = hi <= 11 ? Array.from({ length: hi }, (_, i) => String(i + 1)) : a.order.sort((x, y) => Number(x) - Number(y)); }
    else if (a.type === "yes_no") labels = ["Yes", "No", ...a.order.filter((l) => l !== "Yes" && l !== "No")];
    const answered = a.answered;
    out.push({
      key: a.key, label: a.label, type: a.type, position: a.position, answered,
      avg: a.nums ? Math.round((a.sum / a.nums) * 10) / 10 : null, scaleMax: a.scaleMax,
      bars: TEXTY.includes(a.type) ? [] : labels.map((l) => ({ label: a.type === "star_rating" ? `${l} star${l === "1" ? "" : "s"}` : l, count: a.counts.get(l) ?? 0, pct: answered ? Math.round(((a.counts.get(l) ?? 0) / answered) * 100) : 0 })),
    });
  }
  return out.sort((x, y) => x.position - y.position || x.label.localeCompare(y.label));
}
