import { topicFor } from "./logic";
import type { QDef } from "./types";

/**
 * Turns the plain text of a PDF form into draft questions.
 *
 * It is a best-effort reader, not magic: it recognises the usual ways paper forms are laid out
 * (numbered questions, "Label: ______" blanks, ☐ tick boxes, 1-5 scales, ALL-CAPS section titles)
 * and the admin always reviews and edits the result in the form builder before publishing.
 */
export type ParsedForm = { title: string; intro: string; questions: QDef[] };

/* Characters PDFs use to draw tick boxes and radio buttons (including Wingdings/Symbol private-use glyphs). */
const BOX = "\\u2610\\u2611\\u2612\\u25A1\\u25A2\\u274F\\u2751\\u2752\\u25FB\\u2B1C\\u25CB\\u25EF\\u25CC\\u25C9\\u25CE\\uF06F\\uF0A8\\uF0FE\\uF0A3\\uF072\\uF071";
const BOX_ONE = new RegExp(`[${BOX}]`);
const BOX_ALL = new RegExp(`[${BOX}]|\\[\\s{0,2}[xX✓✔]?\\s{0,2}\\]|\\(\\s{0,2}[xX]?\\s{0,2}\\)`, "g");
const FILL = /(?:_{3,}|\.{4,}|…{2,}|-{5,}|\u2014{3,})/;
const FILL_G = /(?:_{3,}|\.{4,}|…{2,}|-{5,}|\u2014{3,})/g;

const SCALES: string[][] = [
  ["very poor", "poor", "fair", "good", "very good", "excellent"],
  ["poor", "fair", "good", "very good", "excellent"],
  ["strongly disagree", "disagree", "neutral", "agree", "strongly agree"],
  ["very dissatisfied", "dissatisfied", "neutral", "satisfied", "very satisfied"],
  ["never", "rarely", "sometimes", "often", "always"],
  ["not at all", "slightly", "moderately", "very", "extremely"],
];

const slug = (s: string, max = 40) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, max);
const titleCase = (s: string) => s.toLowerCase().replace(/(^|\s)([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
const clean = (s: string) => s.replace(/[\u00a0\t]/g, " ").replace(/[\u200b-\u200d\ufeff]/g, "").replace(/\s+/g, " ").trim();

type Tok =
  | { k: "text"; t: string; fill: boolean }
  | { k: "opt"; t: string }
  | { k: "fill" }
  | { k: "heading"; t: string }
  | { k: "scale"; min: number; max: number; labels?: string[]; minLabel?: string; maxLabel?: string };

type ScaleTok = Extract<Tok, { k: "scale" }>;

/**
 * Find a rating scale in a line. Returns the scale plus any leading text that is really the question
 * ("How satisfied were you? (1 = Not at all, 5 = Extremely)" -> question + scale).
 */
function detectScale(line: string): { scale: ScaleTok; rest: string } | null {
  const bare = line.replace(/^[(\[]\s*|\s*[)\]]$/g, "");
  // "1 2 3 4 5" / "1 - 2 - 3" on its own
  if (/^\d{1,2}(?:\s*[-–,]?\s+\d{1,2}){2,10}$/.test(bare) || /^\d{1,2}(?:\s*[-–,]\s*\d{1,2}){2,10}$/.test(bare)) {
    const all = bare.match(/\d{1,2}/g)!.map(Number);
    if (all.length >= 3 && all.length <= 11 && all.every((n, i) => i === 0 || n === all[i - 1] + 1)) return { scale: { k: "scale", min: all[0], max: all[all.length - 1] }, rest: "" };
  }
  // "1 = Poor ... 5 = Excellent", "1: Not at all, 5: Extremely"
  const eq = /(\d{1,2})\s*[=:\-–]\s*([A-Za-z][A-Za-z' ]{1,24}?)\s*(?:[,;/]|\.{2,}|…|\s+to\s+|\s{2,}|\s+(?=\d))\s*(?:.*?)(\d{1,2})\s*[=:\-–]\s*([A-Za-z][A-Za-z' ]{1,24})\s*\)?\s*$/.exec(line);
  if (eq && Number(eq[3]) > Number(eq[1]) && Number(eq[3]) - Number(eq[1]) <= 10) {
    return { scale: { k: "scale", min: Number(eq[1]), max: Number(eq[3]), minLabel: clean(eq[2]), maxLabel: clean(eq[4]) }, rest: clean(line.slice(0, eq.index).replace(/[(\[]\s*$/, "")) };
  }
  // "1 (poor) to 5 (excellent)"
  const par = /(\d{1,2})\s*\(([^)]{2,24})\)\s*(?:to|-|–|\.{2,}|…)\s*(\d{1,2})\s*\(([^)]{2,24})\)/i.exec(line);
  if (par && Number(par[3]) > Number(par[1]) && Number(par[3]) - Number(par[1]) <= 10) {
    return { scale: { k: "scale", min: Number(par[1]), max: Number(par[3]), minLabel: clean(par[2]), maxLabel: clean(par[4]) }, rest: clean(line.slice(0, par.index)) };
  }
  // "Rate from 1 to 5"
  const to = /\b(?:from|between|scale of|out of)\s+(\d{1,2})\s*(?:to|-|–|and)\s*(\d{1,2})\b/i.exec(line);
  if (to && Number(to[2]) > Number(to[1]) && Number(to[2]) - Number(to[1]) <= 10) return { scale: { k: "scale", min: Number(to[1]), max: Number(to[2]) }, rest: line };
  // A row of words: "Poor  Fair  Good  Very good  Excellent"
  const low = line.toLowerCase().replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim();
  for (const set of SCALES) {
    let from = 0; const hit: string[] = [];
    for (const w of set) { const i = low.indexOf(w, from); if (i >= 0 && (i === 0 || low[i - 1] === " ")) { hit.push(w); from = i + w.length; } }
    const covered = hit.join(" ").length / Math.max(1, low.length);
    if (hit.length >= 3 && hit.length >= set.length - 1 && covered > 0.6) return { scale: { k: "scale", min: 1, max: hit.length, labels: hit.map(titleCase) }, rest: "" };
  }
  return null;
}

function tokenize(text: string): Tok[] {
  const out: Tok[] = [];
  const lines = text.replace(/\r/g, "").split("\n").map(clean).filter(Boolean);
  const isPageNo = (l: string) => /^(page\s*)?\d{1,3}(\s*(of|\/)\s*\d{1,3})?$/i.test(l) && !/^\d$/.test(l);
  for (const raw of lines) {
    if (isPageNo(raw)) continue;
    // 1. A rating scale on its own line.
    const sc = detectScale(raw);
    if (sc) {
      if (sc.rest) out.push({ k: "text", t: sc.rest, fill: false });
      out.push(sc.scale); continue;
    }

    // 2. Tick boxes, possibly several on one line ("☐ Yes ☐ No" or "Yes ☐ No ☐").
    const boxes = raw.match(BOX_ALL)?.length ?? 0;
    if (boxes > 0) {
      const parts = raw.split(BOX_ALL).map(clean);
      if (BOX_ONE.test(raw[0]) || /^(\[|\()/.test(raw)) { parts.slice(1).filter(Boolean).forEach((t) => out.push({ k: "opt", t: t.replace(FILL_G, "").trim() })); continue; }
      const head = parts[0];
      if (/[?:]$/.test(head) || head.length > 30) {
        if (head) out.push({ k: "text", t: head, fill: false });
        parts.slice(1).filter(Boolean).forEach((t) => out.push({ k: "opt", t }));
      } else parts.filter(Boolean).forEach((t) => out.push({ k: "opt", t }));
      continue;
    }

    // 3. Lines that are only a blank to write on.
    if (!raw.replace(FILL_G, "").replace(/[\s_.\-–—…]/g, "")) { out.push({ k: "fill" }); continue; }

    // 4. Lettered / dashed answer choices ("a) Yes", "- Excellent", "• Online").
    const bullet = raw.match(/^(?:[•▪◦‣●■\-–*]|\(?[a-eA-E][.)])\s+(\S.{0,80})$/);
    if (bullet && !/[?:]$/.test(bullet[1])) { out.push({ k: "opt", t: bullet[1] }); continue; }

    // 5. Section headings: ALL CAPS, or "Section 2: Your experience".
    const letters = raw.replace(/[^A-Za-z]/g, "");
    const caps = letters.length >= 4 && raw === raw.toUpperCase() && raw.length <= 70 && !/[?:]$/.test(raw) && !FILL.test(raw);
    if (caps || /^(section|part)\s+[\dA-Za-z]+\s*[:.\-–]/i.test(raw) || /^(section|part)\s+[\dA-Za-z]+$/i.test(raw)) {
      out.push({ k: "heading", t: caps ? titleCase(raw) : raw.replace(/\s*[:.\-–]\s*$/, "") }); continue;
    }

    // 6. Everything else is text. A trailing blank means "write here".
    const hasFill = FILL.test(raw);
    out.push({ k: "text", t: raw.replace(FILL_G, "").replace(/\s*[:：]\s*$/, ":").trim(), fill: hasFill });
  }
  return out;
}

type Draft = {
  label: string; description: string[]; options: string[]; fill: number; scale?: Extract<Tok, { k: "scale" }>;
  section?: string; newPage: boolean; inlineFill: boolean;
};

const isQuestionLine = (t: string) => /\?\s*$/.test(t) || /:\s*$/.test(t) || /^(\(?\d{1,2}[.)]|q\s?\d{1,2}[.:)]|\(?[a-z][.)])\s+\S/i.test(t) && t.length > 6;
const stripNumber = (t: string) => t.replace(/^(\(?\d{1,2}[.)]|q\s?\d{1,2}[.:)]|\(?[a-z][.)])\s+/i, "");

function finish(d: Draft, i: number, keys: Set<string>): QDef {
  let label = stripNumber(d.label).replace(/\s*[:：]\s*$/, "").trim();
  let required = false;
  if (/\*\s*$|\(required\)|\*\s*\(|^\*/i.test(label)) { required = true; label = label.replace(/\s*\(required\)/i, "").replace(/\s*\*+\s*/g, " ").trim(); }
  const optional = /\(optional\)/i.test(label);
  label = label.replace(/\s*\(optional\)/i, "").trim() || "Untitled question";
  if (label.length > 300) label = label.slice(0, 297) + "...";
  const description = d.description.join(" ").slice(0, 300) || null;

  let key = `q${i + 1}_${slug(label, 24) || "question"}`.slice(0, 40);
  while (keys.has(key)) key = `${key.slice(0, 36)}_${keys.size}`;
  keys.add(key);

  const base = { key, label, description, required: required && !optional, category: null as string | null, isOverall: false, config: {} as QDef["config"] };
  const opts = d.options.map((o) => o.trim()).filter(Boolean).slice(0, 15);

  if (d.scale) {
    const s = d.scale;
    const span = s.max - s.min + 1;
    if (s.min === 1 && s.max === 5) {
      return { ...base, type: "star_rating", category: topicFor(label), isOverall: /overall|in general|all things considered|generally/i.test(label), config: s.labels?.length === 5 ? { scaleLabels: s.labels } : {} };
    }
    return { ...base, type: "numeric_rating", category: topicFor(label), isOverall: /overall|in general|all things considered|generally/i.test(label), config: { min: s.min, max: s.max, minLabel: s.minLabel ?? (s.labels?.[0]), maxLabel: s.maxLabel ?? s.labels?.[s.labels.length - 1], ...(s.labels && s.labels.length === span ? { scaleLabels: s.labels } : {}) } };
  }
  if (opts.length >= 2) {
    const yn = opts.length === 2 && opts.map((o) => o.toLowerCase().replace(/[^a-z]/g, "")).sort().join() === "no,yes";
    if (yn) return { ...base, type: "yes_no", config: {} };
    const many = /select all|all that apply|tick all|check all|choose all|more than one|multiple|any that apply/i.test(`${label} ${description ?? ""}`);
    const seen = new Set<string>();
    const options = opts.map((o, n) => { let v = slug(o, 30) || `o${n + 1}`; while (seen.has(v)) v = `${v}_${n}`; seen.add(v); return { value: v, label: o.slice(0, 100) }; });
    return { ...base, type: many ? "multiple_choice" : "single_choice", config: { options } };
  }
  if (opts.length === 1) return { ...base, label: opts[0].slice(0, 300), description: label === opts[0] ? null : label.slice(0, 300), type: "yes_no", config: {} };

  if (/\bdate\b/i.test(label) && !/\bupdate/i.test(label)) return { ...base, type: "date", config: {} };
  if (/\b(rate|rating|how satisfied|satisfaction|how would you score)\b/i.test(label)) return { ...base, type: "star_rating", category: topicFor(label), isOverall: /overall/i.test(label), config: {} };
  const words = label.split(/\s+/).length;
  const short = words <= 4 && !/\?$/.test(label);
  const contactish = /\b(e-?mail|phone|telephone|mobile|whats ?app|name|age|city|country|position|role|school|organi[sz]ation)\b/i.test(label) && words <= 6 && !/\b(like|improve|think|feel|suggest|comment|change)\b/i.test(label);
  if (contactish) return { ...base, type: "short_text", config: {} };
  if (d.fill >= 2 || /\b(comment|suggest|feedback|tell us|explain|describe|why|improve|share|what|how|please|anything|experience|recommend)\b/i.test(label)) return { ...base, type: "long_text", config: {} };
  if (/^(did|do|does|would|will|are|is|was|were|have|has|can|could|should)\b.*\?$/i.test(label) && d.fill === 0 && !d.inlineFill) return { ...base, type: "yes_no", config: {} };
  return { ...base, type: short || d.inlineFill ? "short_text" : "long_text", config: {} };
}

export function parseFormText(text: string): ParsedForm {
  const toks = tokenize(text);
  const drafts: Draft[] = [];
  const intro: string[] = [];
  let title = "";
  let cur: Draft | null = null;
  let loose: string[] = [];          // paragraph lines waiting to see whether a question follows
  let section: string | undefined;
  let newPage = false;
  let first = true;

  const start = (label: string, inlineFill = false): Draft => {
    const d: Draft = { label, description: [], options: [], fill: inlineFill ? 1 : 0, section, newPage, inlineFill };
    // instructions that sat between the previous question and this one become help text
    if (drafts.length && loose.length) d.description = loose.filter((l) => l.length <= 200).slice(-2);
    loose = []; newPage = false;
    drafts.push(d);
    return d;
  };
  const adopt = () => { // a lone text line followed by an answer area is the question
    if (cur || !loose.length) return;
    const l = loose.pop()!; cur = start(l);
    if (!drafts.length || drafts.length === 1) { const i = intro.lastIndexOf(l); if (i >= 0) intro.splice(i, 1); }
  };

  for (const [ti, t] of toks.entries()) {
    const nextK = toks[ti + 1]?.k;
    if (t.k === "heading") {
      if (first && !title) { title = t.t; first = false; continue; }
      cur = null; section = t.t; newPage = true; first = false; continue;
    }
    if (t.k === "opt") { adopt(); if (cur) cur.options.push(t.t); first = false; continue; }
    if (t.k === "scale") { adopt(); if (cur) { cur.scale = t; } first = false; continue; }
    if (t.k === "fill") { adopt(); if (cur) cur.fill++; first = false; continue; }
    // text
    // The first line is the form title, unless an answer area follows it (then it is really a question).
    if (first && !title && !isQuestionLine(t.t) && !t.fill && t.t.length <= 90 && nextK !== "opt" && nextK !== "scale" && nextK !== "fill") { title = t.t; first = false; continue; }
    first = false;
    if (isQuestionLine(t.t) || t.fill) {
      cur = start(t.t, t.fill);
      continue;
    }
    // A plain sentence. If we are already inside an open-ended question it may be a wrapped line of its label.
    if (cur && cur.options.length === 0 && !cur.scale && cur.fill === 0 && /^[a-z(]/.test(t.t)) { cur.label = `${cur.label} ${t.t}`; continue; }
    cur = null;
    loose.push(t.t);
    if (drafts.length === 0) intro.push(t.t);
  }

  const keys = new Set<string>();
  const questions: QDef[] = drafts.map((d, i) => {
    const q = finish(d, i, keys);
    if (d.newPage && d.section) q.config = { ...q.config, newPage: true, section: d.section };
    return q;
  });
  const overall = questions.filter((q) => q.isOverall);
  if (overall.length > 1) overall.slice(1).forEach((q) => { q.isOverall = false; });

  return { title: title.slice(0, 120), intro: intro.join(" ").slice(0, 400), questions };
}
