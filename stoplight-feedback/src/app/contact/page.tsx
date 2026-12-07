import { Globe, Heart, Mail } from "lucide-react";
import { CONTACT } from "@/lib/contact";
import { SiteShell, PageHeader } from "@/components/site/SiteShell";

export const metadata = { title: "Contact" };
const card = "card flex items-center gap-3 p-4 transition sm:gap-4 sm:p-5 hover:border-forest-300 hover:shadow-md";
const tile = "grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-forest-600 text-white";

export default function Contact() {
  return (
    <SiteShell>
      <PageHeader eyebrow="Contact" title="We would love to hear from you" intro="Questions about your feedback or about our work? The Stoplight Approach team is happy to help." />
      <section className="mx-auto max-w-4xl px-4 pb-24 pt-10 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <a href={`mailto:${CONTACT.email}`} className={card}>
            <span className={tile}><Mail className="h-6 w-6" aria-hidden /></span>
            <span className="min-w-0"><strong className="block">Email</strong><span className="break-all text-[13px] text-ink-mute sm:text-sm">{CONTACT.email}</span></span>
          </a>
          <a href={CONTACT.website} target="_blank" rel="noopener noreferrer" className={card}>
            <span className={tile}><Globe className="h-6 w-6" aria-hidden /></span>
            <span><strong className="block">Main website</strong><span className="text-sm text-ink-mute">thestoplightapproach.org</span><span className="sr-only"> (opens in a new tab)</span></span>
          </a>
          <a href={CONTACT.facebook} target="_blank" rel="noopener noreferrer" className={card}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-stop-500 text-lg font-bold text-white" aria-hidden>f</span>
            <span><strong className="block">Facebook</strong><span className="text-sm text-ink-mute">/thestoplightapproach</span><span className="sr-only"> (opens in a new tab)</span></span>
          </a>
          <a href={CONTACT.donate} target="_blank" rel="noopener noreferrer" className={card}>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-clay-500 text-forest-900"><Heart className="h-6 w-6" aria-hidden /></span>
            <span><strong className="block">Support our work</strong><span className="text-sm text-ink-mute">Donate on the main website</span><span className="sr-only"> (opens in a new tab)</span></span>
          </a>
        </div>
        <p className="mt-8 text-center text-sm text-ink-mute">{CONTACT.legal}</p>
      </section>
    </SiteShell>
  );
}
