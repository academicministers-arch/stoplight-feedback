"use client";
import Link from "next/link";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Analytics } from "@/lib/analytics";

const C = { green: "var(--c-green)", lime: "var(--c-lime)", orange: "var(--c-orange)", amber: "var(--c-amber)", red: "var(--c-red)", grid: "var(--c-grid)", text: "var(--c-text)" };
// 1 star = red (stop) ... 5 stars = green (go), like the logo
const RATING_COLORS = [C.red, C.orange, C.amber, C.lime, C.green];
const tip = { contentStyle: { borderRadius: 8, border: "1px solid var(--c-grid)", background: "var(--c-tip)", color: "rgb(var(--ink))", boxShadow: "0 8px 24px -12px rgba(16,24,40,.35)", fontSize: 12 }, labelStyle: { color: "rgb(var(--ink))", fontWeight: 600 }, itemStyle: { color: "rgb(var(--ink-soft))" } };
const axis = { stroke: C.text, fontSize: 12, tickLine: false, axisLine: false } as const;

function Empty({ text = "No feedback matches these filters yet." }: { text?: string }) {
  return <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-sand-300 bg-sand-50 px-4 text-center text-sm text-ink-mute">{text}</div>;
}

export function Panel({ title, subtitle, children, action, height = 280 }: { title: string; subtitle?: string; children: React.ReactNode; action?: React.ReactNode; height?: number }) {
  return (
    <section className="card p-5" aria-label={title}>
      <div className="mb-3 flex items-start justify-between gap-3"><div><h3 className="text-[15px] font-semibold text-forest-900">{title}</h3>{subtitle && <p className="text-xs text-ink-mute">{subtitle}</p>}</div>{action}</div>
      <div style={{ height }}>{children}</div>
    </section>
  );
}

export function RatingPie({ data }: { data: Analytics["distribution"] }) {
  const total = data.reduce((a, b) => a + b.count, 0);
  if (!total) return <Empty />;
  const rows = data.map((d) => ({ name: `${d.rating} star${d.rating > 1 ? "s" : ""}`, value: d.count, rating: d.rating })).filter((d) => d.value > 0);
  return (
    <ResponsiveContainer width="100%" height="100%"><PieChart>
      <Pie data={rows} dataKey="value" nameKey="name" innerRadius={64} outerRadius={92} paddingAngle={2} cornerRadius={4} stroke="none" label={{ fill: "rgb(var(--ink))", fontSize: 12, fontWeight: 600 }}>{rows.map((r) => <Cell key={r.rating} fill={RATING_COLORS[r.rating - 1]} />)}</Pie>
      <Tooltip {...tip} formatter={(v, n) => [`${Number(v)} (${Math.round((Number(v) / total) * 100)}%)`, String(n)]} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "rgb(var(--ink-soft))" }} />
    </PieChart></ResponsiveContainer>
  );
}

export function SentimentPie({ data }: { data: Analytics["sentiment"] }) {
  const rows = [{ name: "Positive", value: data.positive, fill: C.green }, { name: "Neutral", value: data.neutral, fill: C.orange }, { name: "Negative", value: data.negative, fill: C.red }].filter((r) => r.value > 0);
  const total = rows.reduce((a, b) => a + b.value, 0);
  if (!total) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height="100%"><PieChart>
      <Pie data={rows} dataKey="value" nameKey="name" innerRadius={64} outerRadius={92} paddingAngle={2} cornerRadius={4} stroke="none" label={{ fill: "rgb(var(--ink))", fontSize: 12, fontWeight: 600 }}>{rows.map((r) => <Cell key={r.name} fill={r.fill} />)}</Pie>
      <Tooltip {...tip} formatter={(v, n) => [`${Number(v)} (${Math.round((Number(v) / total) * 100)}%)`, String(n)]} /><Legend iconType="circle" wrapperStyle={{ fontSize: 12, color: "rgb(var(--ink-soft))" }} />
    </PieChart></ResponsiveContainer>
  );
}

export function TrendLine({ data, grain }: { data: Analytics["series"]; grain: string }) {
  const pts = data.filter((d) => d.avg !== null);
  if (pts.length < 2) return <Empty text={`A trend needs at least two ${grain}s with ratings. Check back as more responses arrive.`} />;
  return (
    <ResponsiveContainer width="100%" height="100%"><AreaChart data={pts} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
      <defs><linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style={{ stopColor: "var(--c-green)", stopOpacity: 0.28 }} /><stop offset="100%" style={{ stopColor: "var(--c-green)", stopOpacity: 0.02 }} /></linearGradient></defs>
      <CartesianGrid stroke={C.grid} strokeDasharray="4 4" vertical={false} /><XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} {...axis} />
      <Tooltip {...tip} formatter={(v, _n, p) => [`${v} / 5 (${p.payload.count} response${p.payload.count === 1 ? "" : "s"})`, "Average rating"]} />
      <Area type="monotone" dataKey="avg" name="Average rating" stroke="var(--c-green)" strokeWidth={2.5} fill="url(#trendFill)" dot={false} activeDot={{ r: 5 }} />
    </AreaChart></ResponsiveContainer>
  );
}

export function VolumeBar({ data }: { data: Analytics["series"] }) {
  if (!data.length) return <Empty />;
  return (
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
      <CartesianGrid stroke={C.grid} strokeDasharray="4 4" vertical={false} /><XAxis dataKey="label" {...axis} minTickGap={24} /><YAxis allowDecimals={false} {...axis} />
      <Tooltip {...tip} cursor={{ fill: "rgb(var(--sand-100))" }} formatter={(v) => [String(v), "Responses"]} />
      <Bar dataKey="count" name="Responses" fill={C.green} radius={[6, 6, 0, 0]} maxBarSize={18} />
    </BarChart></ResponsiveContainer>
  );
}

export function TopicsBar({ data }: { data: Analytics["topics"] }) {
  if (!data.length) return <Empty text="No topics have been raised yet." />;
  return (
    <ResponsiveContainer width="100%" height="100%"><BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
      <CartesianGrid stroke={C.grid} horizontal={false} /><XAxis type="number" allowDecimals={false} {...axis} /><YAxis type="category" dataKey="topic" width={120} {...axis} />
      <Tooltip {...tip} cursor={{ fill: "rgb(var(--sand-100))" }} formatter={(v) => [String(v), "Responses mentioning this"]} />
      <Bar dataKey="count" name="Responses" fill={C.orange} radius={[0, 6, 6, 0]} maxBarSize={16} label={{ position: "right", fontSize: 12, fill: C.text }} />
    </BarChart></ResponsiveContainer>
  );
}

export function GrainTabs({ grain, base }: { grain: string; base: string }) {
  return (
    <div className="inline-flex rounded-lg bg-sand-100 p-1 text-xs" role="group" aria-label="Group by">
      {(["day", "week", "month"] as const).map((g) => (
        <Link key={g} href={`${base}${base.includes("?") ? "&" : "?"}grain=${g}`} scroll={false} aria-current={grain === g} className={`rounded-md px-3 py-1 font-semibold capitalize ${grain === g ? "bg-forest-700 text-white shadow-sm" : "text-ink-mute hover:text-ink"}`}>{g}</Link>
      ))}
    </div>
  );
}

/** Tiny trend line used inside the key-figure cards. */
export function Spark({ values, color = "var(--c-green)", id }: { values: number[]; color?: string; id: string }) {
  const data = values.map((v, i) => ({ i, v }));
  if (data.length < 2) return <div className="h-full rounded-lg bg-sand-50" aria-hidden />;
  return (
    <ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style={{ stopColor: color, stopOpacity: 0.25 }} /><stop offset="100%" style={{ stopColor: color, stopOpacity: 0 }} /></linearGradient></defs>
      <Area type="stepAfter" dataKey="v" stroke={color} strokeWidth={1.8} fill={`url(#${id})`} dot={false} isAnimationActive={false} />
    </AreaChart></ResponsiveContainer>
  );
}
