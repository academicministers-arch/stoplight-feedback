import test from "node:test";
import assert from "node:assert/strict";
import { computeOverall, contactKeys, deriveTags, sentimentOf, validateAnswers, validateDefinition, normalizeRating } from "../../src/lib/forms/logic";
import { validateContact } from "../../src/lib/forms/contact";
import { csvCell } from "../../src/lib/csv";
import { rateLimit } from "../../src/lib/rate-limit";
import type { QDef } from "../../src/lib/forms/types";

const star = (key: string, extra: Partial<QDef> = {}): QDef => ({ key, type: "star_rating", label: key, required: true, isOverall: false, category: null, config: {}, ...extra });

test("required and range validation", () => {
  const qs = [star("a"), star("b", { required: false })];
  assert.equal(validateAnswers(qs, {}).errors.a, "This question is required.");
  assert.ok(validateAnswers(qs, { a: 9 }).errors.a);
  assert.ok(validateAnswers(qs, { a: 2.5 }).errors.a);
  assert.deepEqual(validateAnswers(qs, { a: 4 }).clean, { a: 4 });
});
test("choice answers must match the defined options", () => {
  const q: QDef = { key: "c", type: "single_choice", label: "c", required: true, isOverall: false, category: null, config: { options: [{ value: "x", label: "X" }, { value: "y", label: "Y" }] } };
  assert.ok(validateAnswers([q], { c: "z" }).errors.c);
  assert.equal(validateAnswers([q], { c: "x" }).errors.c, undefined);
});
test("overall rating prefers the flagged question, else averages", () => {
  const qs = [star("o", { isOverall: true }), star("p")];
  assert.equal(computeOverall(qs, { o: 5, p: 1 }), 5);
  assert.equal(computeOverall([star("p"), star("q")], { p: 4, q: 3 }), 3.5);
  assert.equal(computeOverall([{ ...star("t"), type: "long_text" }], { t: "hi" }), null);
});
test("numeric scales normalise to 1-5", () => {
  const q = { type: "numeric_rating" as const, config: { min: 0, max: 10 } };
  assert.equal(normalizeRating(q, 0), 1); assert.equal(normalizeRating(q, 10), 5); assert.equal(normalizeRating(q, 5), 3);
});
test("sentiment thresholds", () => {
  assert.equal(sentimentOf(4), "positive"); assert.equal(sentimentOf(3.5), "neutral"); assert.equal(sentimentOf(2.9), "negative"); assert.equal(sentimentOf(null), null);
});
test("topics come from comments and from low ratings", () => {
  const qs = [star("clean", { category: "Resources & materials" })];
  assert.deepEqual(deriveTags(qs, { clean: 1 }, "").sort(), ["Resources & materials"]);
  const t = deriveTags(qs, { clean: 5 }, "The workshop was clear but the venue was too far and the facilitator was rude");
  assert.ok(t.includes("Training & workshops")); assert.ok(t.includes("Venue & logistics")); assert.ok(t.includes("Facilitators & staff"));
  assert.deepEqual(deriveTags(qs, { clean: 5 }, "lovely"), []);
});
test("name, email and phone questions are found by their wording", () => {
  const q = (key: string, label: string, type: QDef["type"] = "short_text") => ({ key, label, type });
  assert.deepEqual(contactKeys([q("a", "Your full name"), q("b", "E-mail address"), q("c", "Phone / WhatsApp number")]), { name: "a", email: "b", phone: "c" });
  assert.equal(contactKeys([q("x", "Name of your school")]).name, undefined);
  assert.equal(contactKeys([q("x", "Name of the facilitator")]).name, undefined);
  assert.deepEqual(contactKeys([q("x", "What did you think?", "long_text")]), { name: undefined, email: undefined, phone: undefined });
});
test("form definitions are validated before publishing", () => {
  assert.ok(validateDefinition([]).length);
  assert.ok(validateDefinition([star("a", { label: "" })]).length);
  assert.ok(validateDefinition([{ ...star("a"), type: "single_choice", config: { options: [{ value: "1", label: "Only" }] } }]).length);
  assert.equal(validateDefinition([star("a")]).length, 0);
});
test("contact details are optional but validated, consent required when given", () => {
  assert.deepEqual(validateContact({}).errors, {});
  assert.ok(validateContact({ name: "Ann" }).errors.consent);
  assert.equal(validateContact({ name: "Ann", consent: true }).errors.consent, undefined);
  assert.ok(validateContact({ email: "nope", consent: true }).errors.email);
  assert.ok(validateContact({ phone: "abc", consent: true }).errors.phone);
});
test("CSV cells are quoted and spreadsheet formulas neutralised", () => {
  assert.equal(csvCell('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(csvCell("=HYPERLINK(\"x\")").startsWith("\"'="), true);
  assert.equal(csvCell("+1 555"), "'+1 555");
  assert.equal(csvCell(null), "");
});
test("rate limiter blocks after the limit", () => {
  const k = "t" + Math.random();
  for (let i = 0; i < 3; i++) assert.ok(rateLimit(k, 3, 1000).ok);
  assert.equal(rateLimit(k, 3, 1000).ok, false);
});
