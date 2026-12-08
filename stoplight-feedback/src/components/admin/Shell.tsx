"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, CheckCircle2, ExternalLink, FileText, LayoutDashboard, LogOut, Maximize2, Megaphone, Menu, MessageSquare, MessagesSquare, Moon, Search, Settings, Sun, Users, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/site/Logo";

type Item = { href: string; label: string; icon: React.ElementType; exact?: boolean; badge?: boolean; ownerOnly?: boolean };
const SECTIONS: { title: string; items: Item[] }[] = [
  { title: "Dashboards", items: [{ href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true }] },
  { title: "Responses", items: [
    { href: "/admin/feedback", label: "Feedback responses", icon: MessageSquare, badge: true },
    { href: "/admin/reviewed", label: "Reviewed responses", icon: CheckCircle2 },
    { href: "/admin/summaries", label: "AI summaries", icon: BarChart3 },
  ] },
  { title: "Website", items: [
    { href: "/admin/forms", label: "Feedback forms", icon: FileText },
    { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
  ] },
  { title: "Manage", items: [
    { href: "/admin/support", label: "Support chats", icon: MessagesSquare },
    { href: "/admin/team", label: "Team", icon: Users, ownerOnly: true },
    { href: "/admin/settings", label: "Settings", icon: Settings },
  ] },
];
const THEME_KEY = "slt-admin-theme";

/** Official Stoplight logo (same as the public pages) with an "Admin" label. The logo sits on a white tile so it stays readable in dark mode. */
export function AdminBrand() {
  return (
    <span className="flex items-center gap-3">
      <span className="inline-flex items-center rounded-xl bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-sand-200"><Logo className="h-9 w-auto" /></span>
      <span className="rounded-full bg-forest-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[.22em] text-forest-700">Admin</span>
    </span>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick?: () => void; children: React.ReactNode }) {
  return <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-9 w-9 place-items-center rounded-lg border border-sand-200 bg-white text-ink-soft transition hover:bg-sand-100 hover:text-forest-700">{children}</button>;
}

export function AdminShell({ user, unreviewed, logout, children }: { user: { name: string; role: string }; unreviewed: number; logout: () => Promise<void>; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const path = usePathname();
  const initial = user.name.trim().charAt(0).toUpperCase() || "A";
  const sections = SECTIONS.map((s) => ({ ...s, items: s.items.filter((i) => !i.ownerOnly || user.role === "owner") })).filter((s) => s.items.length);
  const current = sections.flatMap((s) => s.items).filter((i) => (i.exact ? path === i.href : path.startsWith(i.href))).sort((a, b) => b.href.length - a.href.length)[0];

  // Remember the light/dark choice. The class sits on <html> so dialogs rendered outside the shell follow it too.
  useEffect(() => {
    try { setDark(localStorage.getItem(THEME_KEY) === "dark"); } catch {}
    return () => document.documentElement.classList.remove("adm-dark");
  }, []);
  useEffect(() => { document.documentElement.classList.toggle("adm-dark", dark); }, [dark]);
  const toggleTheme = () => setDark((d) => { const n = !d; try { localStorage.setItem(THEME_KEY, n ? "dark" : "light"); } catch {} return n; });
  const toggleFullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); };

  const nav = (
    <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 pb-4">
      {sections.map((s) => (
        <div key={s.title} className="mb-4">
          <p className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[.16em] text-ink-mute">{s.title}</p>
          <ul className="space-y-0.5">
            {s.items.map((n) => {
              const on = n === current;
              return (
                <li key={n.href}>
                  <Link href={n.href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined}
                    className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition", on ? "bg-forest-100 text-forest-700" : "text-ink-soft hover:bg-sand-100 hover:text-ink")}>
                    <n.icon className="h-4 w-4 shrink-0" aria-hidden />{n.label}
                    {n.badge && unreviewed > 0 && <span className="ml-auto rounded-full bg-clay-500 px-2 py-0.5 text-[11px] font-semibold text-white" aria-label={`${unreviewed} unreviewed`}>{unreviewed}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const who = (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-forest-700 text-sm font-bold text-white" aria-hidden>{initial}</span>
      <span className="leading-tight"><span className="block max-w-[10rem] truncate text-[13px] font-semibold text-ink">{user.name}</span><span className="block text-[11px] capitalize text-ink-mute">{user.role}</span></span>
    </span>
  );

  const search = (
    <form action="/admin/feedback" method="get" role="search" className="relative w-full max-w-xs">
      <label htmlFor="admin-search" className="sr-only">Search feedback</label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" aria-hidden />
      <input id="admin-search" name="q" type="search" placeholder="Search…" className="h-9 w-full rounded-full border border-sand-200 bg-sand-50 pl-9 pr-4 text-[13px] text-ink placeholder:text-ink-mute focus:border-forest-700 focus:outline-none focus:ring-2 focus:ring-forest-700/20" />
    </form>
  );

  return (
    <div className="admin-ui min-h-dvh bg-sand-50 text-ink lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-sand-200 bg-white lg:flex">
        <div className="px-5 py-5"><AdminBrand /></div>
        {nav}
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-sand-200 bg-white px-4 py-2.5 sm:px-6">
          <button onClick={() => setOpen(true)} className="grid h-9 w-9 place-items-center rounded-lg border border-sand-200 lg:hidden" aria-label="Open menu" aria-expanded={open}><Menu className="h-4 w-4" /></button>
          <div className="lg:hidden"><AdminBrand /></div>
          <div className="hidden flex-1 lg:block">{search}</div>
          <div className="ml-auto flex items-center gap-2">
            <IconButton label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={toggleTheme}>{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</IconButton>
            <span className="hidden sm:block"><IconButton label="Toggle full screen" onClick={toggleFullscreen}><Maximize2 className="h-4 w-4" /></IconButton></span>
            <a href="/" target="_blank" rel="noopener noreferrer" aria-label="View website" title="View website" className="grid h-9 w-9 place-items-center rounded-lg border border-sand-200 bg-white text-ink-soft transition hover:bg-sand-100 hover:text-forest-700"><ExternalLink className="h-4 w-4" /></a>
            <span className="mx-1 hidden h-6 w-px bg-sand-200 sm:block" aria-hidden />
            <span className="hidden sm:block">{who}</span>
            <form action={logout}><button className="btn-outline btn-sm" aria-label="Sign out"><LogOut className="h-3.5 w-3.5" /><span className="hidden sm:inline">Sign out</span></button></form>
          </div>
        </header>

        {open && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-2xl">
              <div className="flex items-center justify-between p-4"><AdminBrand /><button onClick={() => setOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg border border-sand-200" aria-label="Close menu"><X className="h-4 w-4" /></button></div>
              <div className="px-4 pb-3">{search}</div>
              {nav}
              <div className="border-t border-sand-200 p-4">{who}</div>
            </div>
          </div>
        )}

        <main id="main" className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-4 text-xs text-ink-mute"><span>Admin</span><span className="mx-1.5" aria-hidden>›</span><span className="font-medium text-forest-700">{current?.label ?? "Dashboard"}</span></nav>
          {children}
        </main>
      </div>
    </div>
  );
}
