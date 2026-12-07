import { PDFCheckBox, PDFDocument, PDFDropdown, PDFOptionList, PDFRadioGroup, PDFTextField, type PDFField } from "pdf-lib";
import { parseFormText } from "./pdf-parse";
import { topicFor } from "./logic";
import type { QDef } from "./types";

export const MAX_PDF_BYTES = 5 * 1024 * 1024;
export type ImportResult = {
  title: string; intro: string; questions: QDef[];
  /** "fields" = the PDF has fillable fields; "text" = read from the printed text; "none" = nothing could be read. */
  method: "fields" | "text" | "none";
  pages: number; warnings: string[];
};

const slug = (s: string, max = 40) => s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, max);
/** "full_name" / "fullName" / "Full-Name2" -> "Full name" */
const humanize = (n: string) => {
  const t = n.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : "Question";
};
/** Acrobat's default names ("Text1", "Check Box 3") say nothing about the question. */
const GENERIC = /^(text|check ?box|radio ?button|radio|field|button|drop ?down|combo ?box|list ?box|textfield|form ?field)[\s_.\-]*\d*$/i;

/**
 * The PDF spec allows junk (a BOM, blank lines, a download header) before "%PDF-" as long as it
 * appears within the first 1024 bytes, so look for the marker there instead of at byte 0.
 */
export function pdfStart(buf: Uint8Array): number {
  const limit = Math.min(buf.length - 4, 1024);
  for (let i = 0; i < limit; i++) {
    if (buf[i] === 0x25 && buf[i + 1] === 0x50 && buf[i + 2] === 0x44 && buf[i + 3] === 0x46 && buf[i + 4] === 0x2d) return i;
  }
  return -1;
}

export function isPdf(buf: Uint8Array) {
  return buf.length > 8 && pdfStart(buf) >= 0;
}

/** Drop any bytes before "%PDF-" so the PDF libraries (and the stored copy) start at the header. */
export function normalizePdf(buf: Uint8Array): Uint8Array {
  const i = pdfStart(buf);
  return i > 0 ? buf.subarray(i) : buf;
}

/** Plain text of the PDF, one line per visual line. */
async function readText(buf: Uint8Array): Promise<{ text: string; pages: number }> {
  const { getDocumentProxy, extractText } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buf));
  const r = await extractText(pdf, { mergePages: false });
  const pages = Array.isArray(r.text) ? r.text : [String(r.text)];
  return { text: pages.join("\n"), pages: r.totalPages ?? pages.length };
}

type Located = { field: PDFField; page: number; x: number; y: number };

async function readFields(buf: Uint8Array): Promise<Located[]> {
  const doc = await PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false });
  let fields: PDFField[] = [];
  try { fields = doc.getForm().getFields(); } catch { return []; }
  const pages = doc.getPages();
  return fields.map((field, i) => {
    let page = 0, x = 0, y = -i;
    try {
      const w = field.acroField.getWidgets()[0];
      const ref = w?.P();
      const idx = ref ? pages.findIndex((p) => p.ref === ref) : -1;
      if (idx >= 0) page = idx;
      const r = w?.getRectangle();
      if (r) { x = r.x; y = r.y; }
    } catch { /* keep field order */ }
    return { field, page, x, y };
  }).sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x);
}

function fieldsToQuestions(located: Located[]): QDef[] {
  const qs: QDef[] = [];
  const keys = new Set<string>();
  const key = (label: string) => { let k = `f${qs.length + 1}_${slug(label, 24) || "field"}`.slice(0, 40); while (keys.has(k)) k = `${k.slice(0, 36)}_${keys.size}`; keys.add(k); return k; };
  const mk = (label: string, type: QDef["type"], config: QDef["config"] = {}, required = false): QDef => ({ key: key(label), type, label: label.slice(0, 300), description: null, required, category: type === "star_rating" ? topicFor(label) : null, isOverall: false, config });

  // Check boxes named "Interests_Music", "Interests_Sports" form one multiple-choice question.
  const groups = new Map<string, Located[]>();
  for (const l of located) {
    if (!(l.field instanceof PDFCheckBox)) continue;
    const t = l.field.getName().split(/[_\-.\s]+/).filter(Boolean);
    if (t.length >= 2 && /^[A-Za-z]{3,}$/.test(t[t.length - 1])) { const g = t.slice(0, -1).join(" "); groups.set(g, [...(groups.get(g) ?? []), l]); }
  }
  const grouped = new Set<Located>();
  for (const [, g] of groups) if (g.length >= 2) g.forEach((l) => grouped.add(l));
  const emitted = new Set<string>();

  for (const l of located) {
    const f = l.field, name = f.getName();
    const label = humanize(name);
    const required = (() => { try { return f.isRequired(); } catch { return false; } })();
    if (f instanceof PDFTextField) qs.push(mk(label, f.isMultiline() ? "long_text" : /\bdate\b/i.test(label) ? "date" : "short_text", {}, required));
    else if (f instanceof PDFRadioGroup || f instanceof PDFDropdown || f instanceof PDFOptionList) {
      const opts = (f.getOptions() as string[]).slice(0, 15).map((o, n) => ({ value: slug(o, 30) || `o${n + 1}`, label: o.slice(0, 100) }));
      if (opts.length < 2) continue;
      const yn = opts.length === 2 && opts.map((o) => o.label.toLowerCase()).sort().join() === "no,yes";
      qs.push(yn ? mk(label, "yes_no", {}, required) : mk(label, f instanceof PDFOptionList ? "multiple_choice" : "single_choice", { options: opts }, required));
    } else if (f instanceof PDFCheckBox) {
      if (grouped.has(l)) {
        const t = name.split(/[_\-.\s]+/).filter(Boolean), g = t.slice(0, -1).join(" ");
        if (emitted.has(g)) continue; emitted.add(g);
        const opts = (groups.get(g) ?? []).map((m, n) => { const lab = humanize(m.field.getName().split(/[_\-.\s]+/).pop() ?? ""); return { value: slug(lab, 30) || `o${n + 1}`, label: lab }; });
        qs.push(mk(humanize(g), "multiple_choice", { options: opts }));
      } else qs.push(mk(label, "yes_no", {}, required));
    }
  }
  return qs.slice(0, 40);
}

/** Read a PDF and turn it into draft questions. Never throws for a readable PDF; returns warnings instead. */
export async function importPdf(buf: Uint8Array): Promise<ImportResult> {
  const warnings: string[] = [];
  let text = "", pages = 0, located: Located[] = [];
  try { const t = await readText(buf); text = t.text; pages = t.pages; } catch { warnings.push("The text in this PDF could not be read."); }
  try { located = await readFields(buf); } catch { /* encrypted or not a form */ }
  if (!pages) { try { pages = (await PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false })).getPageCount(); } catch { /* ignore */ } }

  const parsed = parseFormText(text);
  const meaningful = located.filter((l) => !GENERIC.test(l.field.getName())).length;
  const useFields = located.length > 0 && meaningful >= Math.ceil(located.length / 2);

  if (useFields) {
    const questions = fieldsToQuestions(located);
    if (questions.length) {
      warnings.push("This PDF has fillable fields, so their names were used as the question wording. Please check each question.");
      // Without printed questions the "intro" is just a pile of field captions, so keep it only if it reads like sentences.
      const intro = /[.!?]/.test(parsed.intro) && parsed.intro.length >= 40 ? parsed.intro : "";
      return { title: parsed.title, intro, questions, method: "fields", pages, warnings };
    }
  }
  if (parsed.questions.length) {
    if (located.length && !useFields) warnings.push("The PDF's fillable fields have generic names, so the questions were read from the printed text instead.");
    warnings.push("Questions were detected automatically from the PDF text. Please check the wording, answer types and options.");
    return { ...parsed, method: "text", pages, warnings };
  }
  if (text.replace(/\s/g, "").length < 20) warnings.push("No text was found. This looks like a scanned or image-only PDF, which cannot be read automatically. Build the form in the editor, or upload a PDF that was saved from Word or Google Docs.");
  else warnings.push("No questions could be recognised in this PDF. Add them in the editor. The original PDF has been kept for reference.");
  return { title: parsed.title, intro: parsed.intro, questions: [], method: "none", pages, warnings };
}
