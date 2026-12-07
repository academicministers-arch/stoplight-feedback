import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...i: ClassValue[]) => twMerge(clsx(i));
export const uid = () => crypto.randomUUID();

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function makeRef(prefix = "STL") {
  const b = crypto.getRandomValues(new Uint8Array(6));
  return `${prefix}-${Array.from(b, (x) => REF_ALPHABET[x % REF_ALPHABET.length]).join("")}`;
}

const tzOffsetMs = () => (Number(process.env.BUSINESS_UTC_OFFSET_HOURS ?? 3) || 0) * 3600_000;
export function fmtDate(d: Date | number | null | undefined, withTime = true) {
  if (!d) return "—";
  const date = new Date((d instanceof Date ? d.getTime() : d) + tzOffsetMs());
  const s = date.toISOString();
  return withTime ? `${s.slice(0, 10)} ${s.slice(11, 16)}` : s.slice(0, 10);
}
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);
export const round1 = (n: number | null | undefined) => (n == null ? null : Math.round(n * 10) / 10);
export const safeJson = <T,>(s: string | null | undefined, fallback: T): T => {
  try { return s ? (JSON.parse(s) as T) : fallback; } catch { return fallback; }
};
