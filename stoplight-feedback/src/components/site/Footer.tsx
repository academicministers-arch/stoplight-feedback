import Link from "next/link";
import { CONTACT } from "@/lib/contact";
import { BRAND } from "@/lib/brand";
import { Lights, Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="bg-forest-900 text-sand-200">
      <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${BRAND.colors.red} 0 33.3%, ${BRAND.colors.orange} 33.3% 66.6%, ${BRAND.colors.green} 66.6% 100%)` }} aria-hidden />
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1.2fr]">
        <div>
          <div className="inline-block rounded-xl bg-white p-3"><Logo className="h-14 w-auto" /></div>
          <p className="mt-4 max-w-sm text-sm leading-6 text-sand-300">{BRAND.tagline} Your feedback helps us grow emotional intelligence, empathy and kindness in people and communities.</p>
        </div>
        <nav aria-label="Footer" className="text-sm">
          <p className="font-semibold text-white">Explore</p>
          <ul className="mt-3 space-y-2 text-sand-300">
            <li><Link className="hover:text-white" href="/feedback">Give feedback</Link></li>
            <li><Link className="hover:text-white" href="/#announcements">Announcements</Link></li>
            <li><Link className="hover:text-white" href="/contact">Contact</Link></li>
            <li><Link className="hover:text-white" href="/privacy">Privacy</Link></li>
            <li><a className="hover:text-white" href={CONTACT.website} target="_blank" rel="noopener noreferrer">thestoplightapproach.org<span className="sr-only"> (opens in a new tab)</span></a></li>
          </ul>
        </nav>
        <address className="space-y-3 text-sm not-italic text-sand-300">
          <p className="font-semibold text-white">Get in touch</p>
          <p><span className="block text-[11px] uppercase tracking-[.16em] text-clay-300">Email</span><a className="break-all hover:text-white" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></p>
          <p><span className="block text-[11px] uppercase tracking-[.16em] text-clay-300">Follow</span>
            <a className="hover:text-white" href={CONTACT.facebook} target="_blank" rel="noopener noreferrer">Facebook</a> · <a className="hover:text-white" href={CONTACT.youtube} target="_blank" rel="noopener noreferrer">YouTube</a> · <a className="hover:text-white" href={CONTACT.pinterest} target="_blank" rel="noopener noreferrer">Pinterest</a></p>
        </address>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 border-t border-white/10 py-4 text-center text-xs text-sand-300/80">
        <Lights /> <span>© {new Date().getFullYear()} {BRAND.legalName}</span>
      </div>
    </footer>
  );
}
