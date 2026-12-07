import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export type PdfAnswer = { label: string; text: string; section?: string };
export type PdfInput = {
  ref: string;
  submitted: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  showContact: boolean;
  status: string;
  reviewedLine?: string | null;
  followUp?: string | null;
  answers: PdfAnswer[];
};

const A4 = { w: 595.28, h: 841.89 };
const M = 48;
// Stoplight colours: green is the main colour, red and orange appear in the logo mark.
const GREEN = rgb(0, 0.522, 0.31);
const ORANGE = rgb(1, 0.541, 0);
const RED = rgb(0.961, 0, 0.235);
const INK = rgb(0.2, 0.2, 0.2);
const MUTE = rgb(0.43, 0.43, 0.43);
const LINE = rgb(0.88, 0.88, 0.88);
const SAND = rgb(0.96, 0.96, 0.96);

/** Standard PDF fonts only cover Western characters, so anything else is replaced with "?". */
function safe(font: PDFFont, s: string) {
  const set = new Set(font.getCharacterSet());
  const swap: Record<string, string> = { "\u00a0": " ", "\u2011": "-", "\u2212": "-", "\u2605": "*", "\u2713": "v" };
  let out = "";
  for (const ch of (s ?? "").replace(/\r/g, "").replace(/\t/g, "    ")) {
    const c = swap[ch] ?? ch;
    if (c === "\n") { out += c; continue; }
    out += set.has(c.codePointAt(0)!) ? c : "?";
  }
  return out;
}

function wrap(font: PDFFont, text: string, size: number, maxW: number) {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    if (!para.trim()) { lines.push(""); continue; }
    let cur = "";
    for (const word of para.split(/\s+/).filter(Boolean)) {
      let w = word;
      while (font.widthOfTextAtSize(w, size) > maxW) { // break very long words
        let i = w.length - 1;
        while (i > 1 && font.widthOfTextAtSize(w.slice(0, i), size) > maxW) i--;
        if (cur) { lines.push(cur); cur = ""; }
        lines.push(w.slice(0, i)); w = w.slice(i);
      }
      const test = cur ? `${cur} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) <= maxW) cur = test; else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
  }
  return lines;
}

export async function buildFeedbackPdf(d: PdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Stoplight Approach feedback ${d.ref}`);
  doc.setAuthor("The Stoplight Approach");
  doc.setCreator("The Stoplight Approach feedback system");
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique);

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const maxW = A4.w - M * 2;

  const header = () => {
    const top = A4.h - M;
    // A small stoplight mark: red, orange, green.
    page.drawRectangle({ x: M, y: top - 52, width: 20, height: 56, color: rgb(0.22, 0.22, 0.22), borderWidth: 0 });
    [[RED, 38], [ORANGE, 24], [GREEN, 10]].forEach(([c, dy]) => page.drawCircle({ x: M + 10, y: top - 52 + (dy as number) + 4, size: 5.2, color: c as ReturnType<typeof rgb> }));
    const x = M + 34;
    page.drawText("The Stoplight Approach", { x, y: top - 22, size: 18, font: bold, color: GREEN });
    page.drawText(safe(reg, "Feedback response"), { x, y: top - 40, size: 11, font: reg, color: MUTE });
    page.drawRectangle({ x: M, y: top - 66, width: maxW, height: 2, color: ORANGE });
    y = top - 88;
  };
  const need = (h: number) => { if (y - h < M + 28) { page = doc.addPage([A4.w, A4.h]); y = A4.h - M; } };
  const text = (s: string, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; x?: number; width?: number; gap?: number }) => {
    const size = o.size ?? 10, font = o.font ?? reg, x = o.x ?? M, width = o.width ?? maxW, lead = size * 1.4;
    for (const ln of wrap(font, safe(font, s), size, width)) { need(lead); page.drawText(ln, { x, y: y - size, size, font, color: o.color ?? INK }); y -= lead; }
    y -= o.gap ?? 0;
  };
  const kv = (k: string, v: string, col: number) => {
    const colW = maxW / 2, x = M + col * colW;
    page.drawText(safe(reg, k), { x, y: y - 8, size: 8, font: reg, color: MUTE });
    const lines = wrap(bold, safe(bold, v || "-"), 10.5, colW - 12);
    lines.slice(0, 2).forEach((ln, i) => page.drawText(ln, { x, y: y - 22 - i * 13, size: 10.5, font: bold, color: INK }));
    return 22 + Math.min(lines.length, 2) * 13 + 6;
  };

  header();

  // Summary card
  const rows: [string, string, string, string][] = [
    ["Reference", d.ref, "Submitted", d.submitted],
    ["Status", d.status, "Contact details", d.showContact ? "Shown below" : "Hidden for your role"],
  ];
  if (d.reviewedLine || d.followUp) rows.push(["Reviewed", d.reviewedLine || "-", "Follow-up", d.followUp || "-"]);
  const cardH = rows.length * 38 + 16;
  need(cardH);
  page.drawRectangle({ x: M, y: y - cardH, width: maxW, height: cardH, color: SAND });
  let cy = y - 10;
  for (const r of rows) { const save = y; y = cy; kv(r[0], r[1], 0); kv(r[2], r[3], 1); y = save; cy -= 38; }
  y -= cardH + 18;

  // Respondent
  text("Respondent", { size: 12, font: bold, color: GREEN, gap: 4 });
  const guest: [string, string][] = [["Name", d.name]];
  if (d.showContact) guest.push(["Email", d.email || "-"], ["Phone", d.phone || "-"]);
  else guest.push(["Contact details", "Hidden for your role"]);
  for (let i = 0; i < guest.length; i += 2) {
    need(46);
    const save = y; const h1 = kv(guest[i][0], guest[i][1], 0); const h2 = guest[i + 1] ? kv(guest[i + 1][0], guest[i + 1][1], 1) : 0;
    y = save - Math.max(h1, h2);
  }
  y -= 10;

  // Answers, grouped by form section
  let section: string | undefined;
  for (const a of d.answers) {
    if (a.section && a.section !== section) {
      section = a.section;
      need(60);
      y -= 8;
      text(section, { size: 12, font: bold, color: GREEN, gap: 2 });
      page.drawRectangle({ x: M, y: y - 1, width: maxW, height: 0.8, color: LINE });
      y -= 10;
    }
    const lblLines = wrap(bold, safe(bold, a.label), 9.5, maxW).length;
    need(lblLines * 13 + 28);
    text(a.label, { size: 9.5, font: bold, color: INK });
    const empty = !a.text.trim();
    text(empty ? "-" : a.text, { size: 10, font: empty ? italic : reg, color: empty ? MUTE : rgb(0.33, 0.267, 0.231), x: M + 10, width: maxW - 10, gap: 8 });
  }
  if (d.answers.length === 0) text("No answers were recorded.", { font: italic, color: MUTE });

  // Footer on every page
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    p.drawRectangle({ x: M, y: M - 6, width: maxW, height: 0.6, color: LINE });
    p.drawText(safe(reg, `The Stoplight Approach  |  Confidential feedback  |  ${d.ref}`), { x: M, y: M - 20, size: 8, font: reg, color: MUTE });
    const label = `Page ${i + 1} of ${pages.length}`;
    p.drawText(label, { x: A4.w - M - reg.widthOfTextAtSize(label, 8), y: M - 20, size: 8, font: reg, color: MUTE });
  });
  return doc.save();
}
