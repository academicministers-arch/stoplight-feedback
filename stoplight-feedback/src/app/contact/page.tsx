import Link from "next/link";
import { ArrowUpRight, MessageSquareText } from "lucide-react";
import { CONTACT } from "@/lib/contact";
import { SiteShell, PageHeader } from "@/components/site/SiteShell";
import { StoplightIllustration } from "@/components/site/Logo";
import { FacebookIcon, HeartIcon, MailIcon, PinterestIcon, YouTubeIcon } from "@/components/site/BrandIcons";

export const metadata = { title: "Contact" };

/** A contact channel: brand logo on a soft tile, a clear title and where it goes. */
function Channel({ href, title, detail, tile, children, external = true }: { href: string; title: string; detail: string; tile: string; children: React.ReactNode; external?: boolean }) {
  const props = external ? { target: "_blank", rel: "noopener noreferrer" } : {};
  return (
    <a href={href} {...props} className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:border-forest-300 hover:shadow-md sm:p-5">
      <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${tile}`}>{children}</span>
      <span className="min-w-0 flex-1">
        <strong className="block text-base text-ink">{title}</strong>
        <span className="block truncate text-sm text-ink-mute">{detail}</span>
      </span>
      <ArrowUpRight className="h-5 w-5 shrink-0 text-ink-mute transition group-hover:text-forest-700" aria-hidden />
      {external && <span className="sr-only">(opens in a new tab)</span>}
    </a>
  );
}

export default function Contact() {
  return (
    <SiteShell>
      <PageHeader illustration eyebrow="Contact" title="How can we help?" intro="Questions about your feedback or about our work? Reach The Stoplight Approach team in the way that suits you best." />
      <section className="mx-auto max-w-4xl px-4 pb-24 pt-10 sm:px-6">
        {/* Primary: email */}
        <div className="card flex flex-col items-start gap-5 border-t-4 border-t-forest-600 p-6 sm:flex-row sm:items-center sm:p-8">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-forest-50"><MailIcon className="h-9 w-9" /></span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl">Email us</h2>
            <p className="mt-1 text-sm text-ink-soft">The quickest way to reach the team for help, questions or to correct feedback you sent.</p>
            <a href={`mailto:${CONTACT.email}`} className="mt-2 inline-block break-all text-base font-semibold text-forest-700 underline underline-offset-4">{CONTACT.email}</a>
          </div>
          <a href={`mailto:${CONTACT.email}`} className="btn-primary rounded-full px-7">Send an email</a>
        </div>

        <h2 className="mb-4 mt-10 text-lg">Find us online</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Channel href={CONTACT.facebook} title="Facebook" detail="facebook.com/thestoplightapproach" tile="bg-[#0866FF]/10"><FacebookIcon className="h-8 w-8" /></Channel>
          <Channel href={CONTACT.youtube} title="YouTube" detail="The Stoplight Approach International" tile="bg-[#FF0000]/10"><YouTubeIcon className="h-8 w-8" /></Channel>
          <Channel href={CONTACT.pinterest} title="Pinterest" detail="pinterest.ca/thestoplight" tile="bg-[#E60023]/10"><PinterestIcon className="h-8 w-8" /></Channel>
          <Channel href={CONTACT.website} title="Main website" detail="thestoplightapproach.org" tile="bg-sand-100"><StoplightIllustration className="h-10 w-auto" /></Channel>
          <Channel href={CONTACT.donate} title="Support our work" detail="Donate on the main website" tile="bg-clay-50"><HeartIcon className="h-8 w-8" /></Channel>
          <Channel href="/feedback" title="Share your feedback" detail="Tell us what is working and what is not" tile="bg-forest-50" external={false}><MessageSquareText className="h-7 w-7 text-forest-700" aria-hidden /></Channel>
        </div>

        <p className="mt-10 text-center text-sm text-ink-mute">{CONTACT.legal}</p>
        <p className="mt-2 text-center text-xs text-ink-mute">Facebook, YouTube and Pinterest are trademarks of their respective owners. <Link href="/privacy" className="underline">Privacy</Link></p>
      </section>
    </SiteShell>
  );
}
