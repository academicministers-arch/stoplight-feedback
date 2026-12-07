import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { parseFormText } from "../../src/lib/forms/pdf-parse";
import { importPdf, isPdf } from "../../src/lib/forms/pdf-import";
import { validateDefinition } from "../../src/lib/forms/logic";

const types = (t: string) => parseFormText(t).questions.map((q) => q.type);

test("numbered questions, blanks and tick boxes become the right answer types", () => {
  const f = parseFormText(`TRAINING FEEDBACK FORM
Thank you for coming. Please tell us what you think.
1. Your name: ________
2. Which best describes you?
☐ Parent
☐ Teacher
☐ Other
3. Would you recommend us? ☐ Yes ☐ No
4. What could we improve?
______________________
______________________`);
  assert.equal(f.title, "Training Feedback Form");
  assert.match(f.intro, /Thank you for coming/);
  assert.deepEqual(f.questions.map((q) => q.type), ["short_text", "single_choice", "yes_no", "long_text"]);
  assert.deepEqual(f.questions[1].config.options?.map((o) => o.label), ["Parent", "Teacher", "Other"]);
  assert.equal(f.questions[0].label, "Your name");
  assert.equal(validateDefinition(f.questions).length, 0);
});
test("select-all wording gives multiple choice", () => {
  assert.deepEqual(types("Which resources did you use? (select all that apply)\n[ ] Books\n[ ] Podcasts\n[ ] Videos"), ["multiple_choice"]);
});
test("rating scales: numbers, labelled ends and word rows", () => {
  assert.deepEqual(types("How would you rate the training overall?\n1 2 3 4 5"), ["star_rating"]);
  const q = parseFormText("How clear were the materials?\nPoor Fair Good Very good Excellent").questions[0];
  assert.equal(q.type, "star_rating"); assert.deepEqual(q.config.scaleLabels, ["Poor", "Fair", "Good", "Very Good", "Excellent"]);
  const n = parseFormText("How likely are you to recommend us? (1 = Not likely, 10 = Very likely)").questions[0];
  assert.equal(n.type, "numeric_rating"); assert.equal(n.config.max, 10); assert.equal(n.config.minLabel, "Not likely");
});
test("an inline scale belongs to its own question, not the previous one", () => {
  const qs = parseFormText("What is your name?\nHow satisfied were you? (1 = Not at all, 5 = Extremely)\nAny comments?").questions;
  assert.deepEqual(qs.map((q) => q.type), ["short_text", "star_rating", "long_text"]);
});
test("ALL CAPS titles start new pages", () => {
  const qs = parseFormText("My form\nABOUT YOU\n1. Your name:\nYOUR EXPERIENCE\n2. How was it?").questions;
  assert.equal(qs[0].config.section, "About You"); assert.equal(qs[1].config.section, "Your Experience"); assert.equal(qs[1].config.newPage, true);
});
test("keys are unique and valid, and the first overall rating wins", () => {
  const qs = parseFormText("1. Overall, how do you rate us?\n1 2 3 4 5\n2. Overall, how do you rate us?\n1 2 3 4 5").questions;
  assert.equal(new Set(qs.map((q) => q.key)).size, 2);
  assert.ok(qs.every((q) => /^[A-Za-z0-9_-]{1,40}$/.test(q.key)));
  assert.deepEqual(qs.map((q) => q.isOverall), [true, false]);
});
test("page numbers and empty text produce nothing", () => {
  assert.equal(parseFormText("Page 1 of 2\n2\n").questions.length, 0);
  assert.equal(parseFormText("").questions.length, 0);
});

async function textPdf(lines: string[]) {
  const doc = await PDFDocument.create(); const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]); let y = 790;
  for (const l of lines) { page.drawText(l, { x: 50, y, size: 11, font }); y -= 22; }
  return doc.save();
}
test("a PDF with printed questions is read end to end", async () => {
  const bytes = await textPdf(["COMMUNITY FEEDBACK", "Please share your thoughts.", "1. Your name: ________", "2. How was the session?", "[ ] Great", "[ ] Okay", "[ ] Poor", "3. What should we change?", "__________________"]);
  assert.ok(isPdf(bytes));
  const r = await importPdf(bytes);
  assert.equal(r.method, "text");
  assert.deepEqual(r.questions.map((q) => q.type), ["short_text", "single_choice", "long_text"]);
});
test("a fillable PDF uses its field names", async () => {
  const doc = await PDFDocument.create(); const page = doc.addPage(); const form = doc.getForm();
  form.createTextField("full_name").addToPage(page, { x: 50, y: 700, width: 200, height: 20 });
  const comments = form.createTextField("comments"); comments.enableMultiline(); comments.addToPage(page, { x: 50, y: 600, width: 300, height: 60 });
  const radio = form.createRadioGroup("how_was_it"); for (const o of ["Good", "Bad"]) radio.addOptionToPage(o, page, { x: 50, y: 500 - (o === "Bad" ? 30 : 0), width: 15, height: 15 });
  const r = await importPdf(await doc.save());
  assert.equal(r.method, "fields");
  assert.deepEqual(r.questions.map((q) => q.type), ["short_text", "long_text", "single_choice"]);
  assert.equal(r.questions[0].label, "Full name");
});
test("a PDF with no readable text explains why", async () => {
  const doc = await PDFDocument.create(); doc.addPage();
  const r = await importPdf(await doc.save());
  assert.equal(r.method, "none"); assert.match(r.warnings.join(" "), /scanned|No text/i);
});
test("non-PDF bytes are rejected", () => { assert.equal(isPdf(new TextEncoder().encode("hello world, not a pdf")), false); });
