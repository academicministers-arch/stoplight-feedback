import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { SiteShell, PageHeader } from "@/components/site/SiteShell";
import { AnnouncementStrip } from "@/components/site/Announcements";
import { ComingSoon } from "@/components/site/ComingSoon";
import { LiveFormPage } from "@/components/feedback/LiveForm";
import { getPublishedAnnouncements } from "@/lib/content";
import { listLiveForms } from "@/lib/forms/server";

export const metadata = { title: "Share your feedback" };
export const dynamic = "force-dynamic";

/**
 * One open form: show it straight away (so every old link and QR code keeps working).
 * Several open forms: let the visitor choose. No open form: "coming soon".
 */
export default async function FeedbackPage() {
  const open = await listLiveForms().catch(() => []);
  if (open.length === 1) return <LiveFormPage slug={open[0].slug ?? open[0].id} />;

  const news = await getPublishedAnnouncements(2).catch(() => []);
  const groups = new Map<string, typeof open>();
  for (const f of open) groups.set(f.audience ?? "Other feedback forms", [...(groups.get(f.audience ?? "Other feedback forms") ?? []), f]);

  return (
    <SiteShell>
      <PageHeader illustration eyebrow="Feedback" title={open.length ? "Choose your feedback form" : "Feedback form coming soon"} intro={open.length ? "Pick the form that matches how you took part. Your answers go straight to The Stoplight Approach team." : "We are getting things ready. Please check back shortly."} />
      <section className="mx-auto max-w-3xl px-4 pb-28 pt-10 sm:px-6">
        <AnnouncementStrip items={news} />
        {open.length === 0 ? <ComingSoon /> : (
          <div className="space-y-8">
            {[...groups].map(([group, items]) => (
              <div key={group}>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-ink-mute">{group}</h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {items.map((f) => (
                    <li key={f.id}>
                      <Link href={`/feedback/${f.slug ?? f.id}`} className="card group flex h-full flex-col gap-1 p-5 transition hover:shadow-md">
                        <span className="text-lg font-semibold text-forest-900">{f.title}</span>
                        {f.intro && <span className="line-clamp-2 text-sm text-ink-soft">{f.intro}</span>}
                        <span className="mt-auto flex items-center gap-1.5 pt-3 text-sm font-semibold text-forest-700">Open this form <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden /></span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </SiteShell>
  );
}
