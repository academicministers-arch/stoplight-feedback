import { StoplightMark } from "./Logo";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { SupportWidget } from "./SupportWidget";

/** Shared public frame. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return <><Navbar /><main id="main">{children}</main><Footer /><SupportWidget /></>;
}

/** Green banner at the top of inner pages, with the red / orange / green lights. */
export function PageHeader({ eyebrow, title, intro }: { eyebrow: string; title: string; intro?: string }) {
  return (
    <section className="relative isolate overflow-hidden bg-forest-800">
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-br from-forest-700 via-forest-800 to-forest-900" />
      <div aria-hidden className="pointer-events-none absolute right-[8%] top-1/2 hidden -translate-y-1/2 opacity-30 md:block"><StoplightMark className="h-44 w-auto" /></div>
      <div className="mx-auto max-w-7xl px-4 py-12 text-white sm:px-6 sm:py-16">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[.16em] ring-1 ring-white/25"><span aria-hidden className="h-2 w-2 rounded-full bg-clay-400" />{eyebrow}</p>
        <h1 className="mt-5 max-w-3xl text-3xl font-semibold leading-tight text-white sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-base leading-7 text-white/85 sm:text-lg">{intro}</p>}
      </div>
    </section>
  );
}
