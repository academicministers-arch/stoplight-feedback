import Link from "next/link";
import { ArrowRight, ClipboardList, HeartHandshake, SearchCheck } from "lucide-react";
import { SiteShell } from "@/components/site/SiteShell";
import { Logo } from "@/components/site/Logo";
import { HeroSlideshow } from "@/components/site/HeroSlideshow";
import { AnnouncementCards } from "@/components/site/Announcements";
import { Pillars } from "@/components/site/Pillars";
import { getPublishedAnnouncements } from "@/lib/content";
import { listLiveForms } from "@/lib/forms/server";
import { BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";

const steps = [
  { icon: ClipboardList, color: "bg-stop-500", title: "Share your thoughts", text: "Open the feedback form and answer what you like. Giving your name is optional, so you can stay anonymous." },
  { icon: SearchCheck, color: "bg-clay-500", title: "We read every response", text: "Our team reviews each response, looks for patterns and follows up where it helps." },
  { icon: HeartHandshake, color: "bg-forest-600", title: "We keep improving", text: "Your feedback shapes our resources, training and communication for the people and communities we serve." },
];

export default async function Home() {
  const [open, news] = await Promise.all([listLiveForms().catch(() => []), getPublishedAnnouncements(6).catch(() => [])]);
  const live = open.length > 0;
  return (
    <SiteShell>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[1fr_1.05fr] lg:gap-14">
        <div>
          <p className="eyebrow">Feedback</p>
          <h1 className="mt-3 text-4xl leading-[1.1] text-ink sm:text-6xl">Your voice helps build <span className="text-forest-600">a kinder world</span></h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-ink-soft">{BRAND.tagline} Tell The Stoplight Approach what is working and what could be better. It takes only a few minutes.</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {live ? (
              <Link href="/feedback" className="btn-primary rounded-full px-8 py-3 text-base">Share your feedback <ArrowRight className="h-4 w-4" aria-hidden /></Link>
            ) : (
              <>
                <span className="inline-flex items-center gap-2 rounded-full bg-clay-50 px-5 py-3 text-sm font-semibold text-clay-800 ring-1 ring-clay-200"><span aria-hidden className="h-2.5 w-2.5 rounded-full bg-clay-500" />Feedback form coming soon</span>
                <Link href="/feedback" className="btn-outline rounded-full px-6">Learn more</Link>
              </>
            )}
            <a href="#announcements" className="btn-outline rounded-full px-6">Announcements</a>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-xl pt-7 lg:max-w-none">
          <HeroSlideshow />
          {/* Status card with the official logo */}
          <div className="absolute left-4 top-0 z-10 flex items-center gap-3 rounded-2xl bg-white py-2.5 pl-3 pr-5 shadow-soft ring-1 ring-sand-200 sm:left-6">
            <Logo className="h-11 w-auto max-w-[9rem]" />
            <span aria-hidden className="h-9 w-px bg-sand-200" />
            <p className="flex items-center gap-2 text-sm font-semibold leading-tight text-ink" role="status">
              <span aria-hidden className={`h-3 w-3 shrink-0 rounded-full ${live ? "bg-forest-600" : "bg-clay-500"}`} />
              {live ? "Go: we are listening" : "Slow down: almost ready"}
            </p>
          </div>
        </div>
      </section>

      <section id="announcements" className="scroll-mt-24 border-y border-sand-200 bg-white py-14 sm:py-16" aria-labelledby="ann-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="eyebrow">News from the team</p>
          <h2 id="ann-title" className="mt-2 text-3xl sm:text-4xl">Announcements</h2>
          <div className="mt-8"><AnnouncementCards items={news} /></div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20" aria-labelledby="vision-title">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Why your feedback matters</p>
          <h2 id="vision-title" className="mt-2 text-3xl sm:text-4xl">Resilient people. Responsive communities. A transformed world.</h2>
        </div>
        <div className="mt-12"><Pillars /></div>
      </section>

      <section id="how" className="scroll-mt-24 bg-white py-16 sm:py-20" aria-labelledby="how-title">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="how-title" className="text-center text-3xl sm:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="card p-6">
                <span className={`grid h-12 w-12 place-items-center rounded-full text-white ${s.color}`}><s.icon className="h-6 w-6" aria-hidden /></span>
                <p className="mt-4 text-xs font-semibold uppercase tracking-[.14em] text-ink-mute">Step {i + 1}</p>
                <h3 className="mt-1 text-xl">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-7 text-ink-soft">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-forest-700 py-14 text-white">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-5 px-4 text-center sm:px-6">
          <h2 className="text-3xl text-white sm:text-4xl">{live ? "Ready to share your thoughts?" : "Our feedback form is on its way"}</h2>
          <p className="max-w-xl text-white/85">{live ? "Every response is read by our team. Thank you for helping us grow." : "Check back soon. When it opens, it will appear on the Feedback page."}</p>
          <Link href="/feedback" className="btn-clay rounded-full px-8">{live ? "Give feedback" : "Visit the Feedback page"}</Link>
        </div>
      </section>
    </SiteShell>
  );
}
