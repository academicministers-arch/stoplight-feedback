export type Preset = { key: string; label: string; from?: string; to?: string };

const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (y: number, m: number, d: number) => iso(new Date(Date.UTC(y, m, d)));

/** Last day of a YYYY-MM month, or undefined if the text is not a valid month. */
export function monthRange(month: string | undefined): { from: string; to: string } | undefined {
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return undefined;
  const [y, m] = month.split("-").map(Number);
  return { from: day(y, m - 1, 1), to: day(y, m, 0) };
}

/** Quick report periods in the organisation's local time (offsetHours from UTC). Months and years are calendar months and years. */
export function periodPresets(now: number, offsetHours: number): Preset[] {
  const biz = new Date(now + offsetHours * 3600_000);
  const y = biz.getUTCFullYear(), m = biz.getUTCMonth();
  const today = iso(biz);
  const back = (n: number) => iso(new Date(biz.getTime() - n * 86400_000));
  return [
    { key: "7d", label: "7 days", from: back(6), to: today },
    { key: "30d", label: "30 days", from: back(29), to: today },
    { key: "90d", label: "90 days", from: back(89), to: today },
    { key: "month", label: "This month", from: day(y, m, 1), to: today },
    { key: "lastmonth", label: "Last month", from: day(y, m - 1, 1), to: day(y, m, 0) },
    { key: "year", label: "This year", from: day(y, 0, 1), to: today },
    { key: "lastyear", label: "Last year", from: day(y - 1, 0, 1), to: day(y - 1, 11, 31) },
    { key: "all", label: "All time" },
  ];
}
