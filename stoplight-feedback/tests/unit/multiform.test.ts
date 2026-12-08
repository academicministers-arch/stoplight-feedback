import test from "node:test";
import assert from "node:assert/strict";
import { slugify, pickSlug } from "../../src/lib/forms/slug";
import { monthRange, periodPresets } from "../../src/lib/periods";
import { summariseQuestions, type AnswerRow } from "../../src/lib/forms/stats";

test("slugify makes safe web addresses", () => {
  assert.equal(slugify("Stoplight School, Term 1!"), "stoplight-school-term-1");
  assert.equal(slugify("Café & Camp 2026"), "cafe-and-camp-2026");
  assert.equal(slugify("   "), "form");
  assert.equal(slugify("../../etc/passwd"), "etc-passwd");
  assert.ok(slugify("x".repeat(200)).length <= 48);
});

test("pickSlug avoids clashes", () => {
  assert.equal(pickSlug("Camp", new Set()), "camp");
  assert.equal(pickSlug("Camp", new Set(["camp"])), "camp-2");
  assert.equal(pickSlug("Camp", new Set(["camp", "camp-2"])), "camp-3");
});

test("month and period ranges", () => {
  assert.deepEqual(monthRange("2026-02"), { from: "2026-02-01", to: "2026-02-28" });
  assert.deepEqual(monthRange("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
  assert.equal(monthRange("2026-13"), undefined);
  assert.equal(monthRange("nope"), undefined);
  const p = Object.fromEntries(periodPresets(Date.UTC(2026, 0, 15, 12), 0).map((x) => [x.key, x]));
  assert.deepEqual([p.month.from, p.month.to], ["2026-01-01", "2026-01-15"]);
  assert.deepEqual([p.lastmonth.from, p.lastmonth.to], ["2025-12-01", "2025-12-31"]);   // January looks back into last year
  assert.deepEqual([p.lastyear.from, p.lastyear.to], ["2025-01-01", "2025-12-31"]);
  assert.equal(p.all.from, undefined);
});

const row = (o: Partial<AnswerRow>): AnswerRow => ({ questionKey: "q", type: "star_rating", label: "Q", position: 0, config: "{}", valueNumber: null, valueJson: null, ...o });

test("rating, choice and yes/no breakdowns", () => {
  const opts = JSON.stringify({ options: [{ value: "a", label: "Morning" }, { value: "b", label: "Evening" }] });
  const rows: AnswerRow[] = [
    row({ valueNumber: 5, valueJson: "5" }), row({ valueNumber: 4, valueJson: "4" }), row({ valueNumber: 4, valueJson: "4" }),
    row({ questionKey: "c", type: "single_choice", label: "When?", position: 1, config: opts, valueJson: '"a"' }),
    row({ questionKey: "c", type: "single_choice", label: "When?", position: 1, config: opts, valueJson: '"b"' }),
    row({ questionKey: "c", type: "single_choice", label: "When?", position: 1, config: opts, valueJson: '"a"' }),
    row({ questionKey: "m", type: "multiple_choice", label: "Which?", position: 2, config: opts, valueJson: '["a","b"]' }),
    row({ questionKey: "y", type: "yes_no", label: "Again?", position: 3, valueJson: '"yes"' }),
    row({ questionKey: "t", type: "long_text", label: "Comments", position: 4, valueJson: '"nice"' }),
  ];
  const s = summariseQuestions(rows);
  assert.equal(s.length, 5);
  assert.equal(s[0].answered, 3); assert.equal(s[0].avg, 4.3);
  assert.deepEqual(s[0].bars.map((b) => b.count), [0, 0, 0, 2, 1]);
  assert.deepEqual(s[1].bars, [{ label: "Morning", count: 2, pct: 67 }, { label: "Evening", count: 1, pct: 33 }]);
  assert.deepEqual(s[2].bars.map((b) => [b.label, b.count]), [["Morning", 1], ["Evening", 1]]);
  assert.deepEqual(s[3].bars.map((b) => [b.label, b.count]), [["Yes", 1], ["No", 0]]);
  assert.equal(s[4].answered, 1); assert.deepEqual(s[4].bars, []);
});

test("a removed option is still reported under its stored value", () => {
  const s = summariseQuestions([row({ questionKey: "c", type: "single_choice", config: JSON.stringify({ options: [] }), valueJson: '"old"' })]);
  assert.equal(s[0].bars[0].label, "old");
});
