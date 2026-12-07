import type { Sentiment } from "@/lib/db/schema";
import { isRating, TOPICS, type AnswerValue, type QDef } from "./types";

const empty = (v: unknown) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

/** Validate raw answers against the question definitions. Used by BOTH the browser and the server. */
export function validateAnswers(questions: QDef[], raw: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  const clean: Record<string, AnswerValue> = {};
  for (const q of questions) {
    const v = raw[q.key];
    if (empty(v)) { if (q.required) errors[q.key] = "This question is required."; continue; }
    switch (q.type) {
      case "short_text":
      case "long_text": {
        if (typeof v !== "string") { errors[q.key] = "Invalid answer."; break; }
        const t = v.trim();
        const max = q.type === "short_text" ? 200 : 2000;
        if (!t) { if (q.required) errors[q.key] = "This question is required."; break; }
        if (t.length > max) { errors[q.key] = `Please keep this under ${max} characters.`; break; }
        clean[q.key] = t; break;
      }
      case "single_choice":
      case "yes_no": {
        const allowed = q.type === "yes_no" ? ["yes", "no"] : (q.config.options ?? []).map((o) => o.value);
        if (typeof v !== "string" || !allowed.includes(v)) errors[q.key] = "Please choose one of the options.";
        else clean[q.key] = v;
        break;
      }
      case "multiple_choice": {
        const allowed = (q.config.options ?? []).map((o) => o.value);
        if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !allowed.includes(x))) errors[q.key] = "Please choose from the options.";
        else clean[q.key] = Array.from(new Set(v as string[]));
        break;
      }
      case "star_rating":
      case "numeric_rating": {
        const min = q.type === "star_rating" ? 1 : q.config.min ?? 1;
        const max = q.type === "star_rating" ? 5 : q.config.max ?? 10;
        const n = typeof v === "number" ? v : Number(v);
        if (!Number.isInteger(n) || n < min || n > max) errors[q.key] = `Please choose a rating from ${min} to ${max}.`;
        else clean[q.key] = n;
        break;
      }
      case "date": {
        if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) errors[q.key] = "Please enter a valid date.";
        else clean[q.key] = v;
        break;
      }
    }
  }
  return { errors, clean };
}

/** Convert a rating answer to a 1–5 scale. */
export function normalizeRating(q: Pick<QDef, "type" | "config">, v: AnswerValue | undefined): number | null {
  if (typeof v !== "number") return null;
  if (q.type === "star_rating") return v;
  if (q.type === "numeric_rating") {
    const min = q.config.min ?? 1, max = q.config.max ?? 10;
    return max > min ? 1 + ((v - min) / (max - min)) * 4 : null;
  }
  return null;
}

export function computeOverall(questions: QDef[], clean: Record<string, AnswerValue>): number | null {
  const scores = questions.filter((q) => isRating(q.type)).map((q) => ({ q, s: normalizeRating(q, clean[q.key]) })).filter((x): x is { q: QDef; s: number } => x.s !== null);
  if (!scores.length) return null;
  const flagged = scores.find((x) => x.q.isOverall);
  const val = flagged ? flagged.s : scores.reduce((a, b) => a + b.s, 0) / scores.length;
  return Math.round(val * 100) / 100;
}

export function sentimentOf(overall: number | null): Sentiment | null {
  if (overall === null) return null;
  return overall >= 4 ? "positive" : overall >= 3 ? "neutral" : "negative";
}
export const isLowRated = (overall: number | null) => overall !== null && overall < 3;

const KEYWORDS: Record<string, RegExp> = {
  "Training & workshops": /\b(training|trainer|workshop\w*|seminar\w*|course\w*|session\w*|webinar\w*|class(?:es)?|lesson\w*)\b/i,
  "Resources & materials": /\b(resource\w*|book\w*|handbook|ebook\w*|podcast\w*|video\w*|material\w*|poster\w*|card\w*|guide\w*|download\w*)\b/i,
  "Content & clarity": /\b(clear|unclear|confus\w*|understand\w*|explain\w*|simple|complex|content|example\w*|practical|relevant|language|translat\w*)\b/i,
  "Facilitators & staff": /\b(facilitator\w*|staff|team|presenter\w*|speaker\w*|helpful|friendly|rude|respectful|knowledgeable|professional)\b/i,
  "Communication": /\b(communicat\w*|email\w*|reply|replied|response|follow-?up|updates?|information|newsletter|reminder\w*)\b/i,
  "Venue & logistics": /\b(venue|room|location|time\w*|schedule\w*|late|early|travel|transport\w*|food|lunch|refreshment\w*|seating|logistic\w*)\b/i,
  "Website & online": /\b(website|online|internet|link|login|app|zoom|platform|slow|download\w*|page)\b/i,
  "Impact & results": /\b(impact|result\w*|change\w*|improv\w*|behaviou?r\w*|relationship\w*|calm\w*|emotion\w*|children|child|students?|teachers?|parents?|difference)\b/i,
  "Cost & value": /\b(price\w*|expensive|cost\w*|value|cheap|worth|afford\w*|free|donat\w*|fee\w*)\b/i,
};

/** The first topic whose keywords appear in the text, or null. Used to suggest a topic for imported questions. */
export function topicFor(text: string): string | null {
  for (const [topic, re] of Object.entries(KEYWORDS)) if (re.test(text)) return topic;
  return null;
}

/** Topics a respondent raised: keyword matches in their words plus any category they rated 2 or lower. */
export function deriveTags(questions: QDef[], clean: Record<string, AnswerValue>, comments: string): string[] {
  const tags = new Set<string>();
  for (const [topic, re] of Object.entries(KEYWORDS)) if (re.test(comments)) tags.add(topic);
  for (const q of questions) {
    if (!isRating(q.type) || !q.category) continue;
    const s = normalizeRating(q, clean[q.key]);
    if (s !== null && s <= 2 && (TOPICS as readonly string[]).includes(q.category)) tags.add(q.category);
  }
  return Array.from(tags);
}

export function answerToText(q: Pick<QDef, "type" | "config">, v: AnswerValue | undefined): string {
  if (v === undefined) return "";
  if (Array.isArray(v)) { const m = new Map((q.config.options ?? []).map((o) => [o.value, o.label])); return v.map((x) => m.get(x) ?? x).join(", "); }
  if (q.type === "single_choice") return (q.config.options ?? []).find((o) => o.value === v)?.label ?? String(v);
  if (q.type === "yes_no") return v === "yes" ? "Yes" : "No";
  if (q.type === "star_rating") return `${v} / 5${q.config.scaleLabels?.[Number(v) - 1] ? ` (${q.config.scaleLabels[Number(v) - 1]})` : ""}`;
  if (q.type === "numeric_rating") {
    const lab = q.config.scaleLabels?.[Number(v) - (q.config.min ?? 1)];
    return lab ? `${lab} (${v} / ${q.config.max ?? 10})` : `${v} / ${q.config.max ?? 10}`;
  }
  return String(v);
}

/**
 * Which questions hold the respondent's name, email and phone. An uploaded PDF can word these any way
 * ("Your name", "E-mail address", "WhatsApp"), so they are found by their text, never by a fixed key.
 */
export function contactKeys(questions: Pick<QDef, "key" | "type" | "label">[]): { name?: string; email?: string; phone?: string } {
  const text = questions.filter((q) => q.type === "short_text");
  const find = (re: RegExp, skip?: RegExp) => text.find((q) => re.test(q.label) && !(skip && skip.test(q.label)))?.key;
  return {
    email: find(/\be-?mail\b/i),
    phone: find(/\b(phone|telephone|mobile|whats ?app|cell|contact number|tel\b)/i),
    name: find(/\bname\b/i, /\b(organi[sz]ation|school|company|church|institution|facilitator|trainer|project|event|course|workshop|child|student)\b/i),
  };
}

/** Validate a form definition before it can be published. Returns a list of problems. */
export function validateDefinition(qs: QDef[]): string[] {
  const p: string[] = [];
  if (!qs.length) p.push("Add at least one question.");
  const keys = new Set<string>();
  qs.forEach((q, i) => {
    const n = `Question ${i + 1}`;
    if (keys.has(q.key)) p.push(`${n}: duplicate identifier.`); keys.add(q.key);
    if (!q.label.trim()) p.push(`${n}: the question text is empty.`);
    if (q.label.length > 300) p.push(`${n}: the question text is too long.`);
    if (q.type === "single_choice" || q.type === "multiple_choice") {
      const o = q.config.options ?? [];
      if (o.length < 2) p.push(`${n}: add at least two options.`);
      if (o.some((x) => !x.label.trim())) p.push(`${n}: an option is empty.`);
      if (new Set(o.map((x) => x.label.trim().toLowerCase())).size !== o.length) p.push(`${n}: options must be different.`);
    }
    if (q.type === "numeric_rating") {
      const { min = 1, max = 10 } = q.config;
      if (!Number.isInteger(min) || !Number.isInteger(max) || max <= min || max - min > 10) p.push(`${n}: the scale must be whole numbers, with a maximum greater than the minimum (up to 11 points).`);
    }
    if (q.isOverall && !isRating(q.type)) p.push(`${n}: only a rating can be the overall rating.`);
  });
  if (qs.filter((q) => q.isOverall).length > 1) p.push("Only one question can be the overall rating.");
  return p;
}
