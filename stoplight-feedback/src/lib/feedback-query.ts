import "server-only";
import { and, eq, gte, lt, or, sql, type SQL } from "drizzle-orm";
import { feedback } from "@/lib/db/schema";
import { dayStart } from "@/lib/analytics";

export type ListParams = { q?: string; rating?: string; from?: string; to?: string; topic?: string; status?: string; form?: string };
export const PAGE_SIZE = 20;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
const validDate = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export function feedbackConditions(p: ListParams, canSeeContact: boolean): SQL | undefined {
  const c: (SQL | undefined)[] = [];
  if (p.form && /^[\w-]{1,64}$/.test(p.form)) c.push(eq(feedback.formId, p.form));
  const q = p.q?.trim().slice(0, 100);
  if (q) {
    const pat = `%${escapeLike(q)}%`;
    const fields = [sql`${feedback.name} like ${pat} escape '\\'`, sql`${feedback.ref} like ${pat} escape '\\'`];
    if (canSeeContact) fields.push(sql`${feedback.phone} like ${pat} escape '\\'`, sql`${feedback.email} like ${pat} escape '\\'`);
    c.push(or(...fields));
  }
  if (p.rating && /^[1-5]$/.test(p.rating)) c.push(sql`cast(round(${feedback.overallRating}) as integer) = ${Number(p.rating)}`);
  if (validDate(p.from)) c.push(gte(feedback.createdAt, new Date(dayStart(p.from!) * 1000)));
  if (validDate(p.to)) c.push(lt(feedback.createdAt, new Date((dayStart(p.to!) + 86400) * 1000)));
  if (p.topic) c.push(sql`exists (select 1 from feedback_tags t where t.feedback_id = ${feedback.id} and t.tag = ${p.topic.slice(0, 40)})`);
  switch (p.status) {
    case "unreviewed": c.push(eq(feedback.reviewStatus, "unreviewed")); break;
    case "reviewed": c.push(eq(feedback.reviewStatus, "reviewed")); break;
    case "open": c.push(eq(feedback.resolution, "open")); break;
    case "resolved": c.push(eq(feedback.resolution, "resolved")); break;
    case "low": c.push(sql`${feedback.overallRating} < 3`); break;
    case "anonymous": c.push(sql`${feedback.name} is null`); break;
  }
  return c.length ? and(...c) : undefined;
}
