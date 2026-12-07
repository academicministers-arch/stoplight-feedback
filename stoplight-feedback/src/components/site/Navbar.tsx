"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";

const links = [
  { href: "/", label: "Home" },
  { href: "/#announcements", label: "Announcements" },
  { href: "/#how", label: "How it works" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
];
const CTA = { href: "/feedback", label: "Give feedback" };

export function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const active = (href: string) => (href === "/" ? pathname === "/" : !href.includes("#") && pathname.startsWith(href));
  const onCta = pathname.startsWith(CTA.href);
  return (
    <header className="sticky top-0 z-40 border-b border-sand-200 bg-white/95 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="The Stoplight Approach feedback home" className="shrink-0 rounded-lg"><Logo showName /></Link>
        <ul className="hidden items-center gap-1 lg:flex">
          {links.map((l) => {
            const on = active(l.href);
            return (
              <li key={l.href}>
                <Link href={l.href} aria-current={on ? "page" : undefined} className={`nav-link block rounded-full px-4 py-2 transition ${on ? "bg-forest-50 text-forest-700" : "text-ink-soft hover:bg-forest-50 hover:text-forest-700"}`}>{l.label}</Link>
              </li>
            );
          })}
        </ul>
        <div className="hidden lg:block"><Link href={CTA.href} aria-current={onCta ? "page" : undefined} className="btn-primary min-h-11 rounded-full px-6">{CTA.label}</Link></div>
        <button className="grid h-10 w-10 place-items-center rounded-lg border border-sand-200 text-forest-800 lg:hidden" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
        </button>
      </nav>
      {open && (
        <div id="mobile-menu" className="border-t border-sand-200 bg-white px-4 pb-5 pt-2 shadow-soft lg:hidden">
          <ul className="flex flex-col divide-y divide-sand-200">
            {links.map((l) => (
              <li key={l.href}><Link href={l.href} onClick={() => setOpen(false)} className={`nav-link block px-2 py-3.5 ${active(l.href) ? "text-forest-700" : "text-ink-soft"}`}>{l.label}</Link></li>
            ))}
          </ul>
          <Link href={CTA.href} onClick={() => setOpen(false)} className="btn-primary mt-3 w-full rounded-full">{CTA.label}</Link>
        </div>
      )}
    </header>
  );
}
