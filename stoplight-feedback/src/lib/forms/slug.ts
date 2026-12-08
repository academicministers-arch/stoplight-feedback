/** Who a form is for. Used to group forms in lists and in the dashboard picker. */
export const AUDIENCES = ["School", "Organisation", "Individual", "Conference", "Camp", "Event", "Other"] as const;
export type Audience = (typeof AUDIENCES)[number];
export const isAudience = (v: unknown): v is Audience => typeof v === "string" && (AUDIENCES as readonly string[]).includes(v);

/** Turn a form title into a web address part: "Stoplight School, Term 1!" becomes "stoplight-school-term-1". */
export function slugify(input: string): string {
  const s = input
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return s || "form";
}

/** Pick the first free slug: base, base-2, base-3 ... */
export function pickSlug(base: string, taken: Set<string>): string {
  const b = slugify(base);
  if (!taken.has(b)) return b;
  for (let i = 2; i < 1000; i++) { const c = `${b}-${i}`; if (!taken.has(c)) return c; }
  return `${b}-${Date.now().toString(36)}`;
}
