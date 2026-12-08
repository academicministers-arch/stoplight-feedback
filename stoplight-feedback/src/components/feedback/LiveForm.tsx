import { Download } from "lucide-react";
import { SiteShell, PageHeader } from "@/components/site/SiteShell";
import { AnnouncementStrip } from "@/components/site/Announcements";
import { ComingSoon } from "@/components/site/ComingSoon";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { getPublishedAnnouncements } from "@/lib/content";
import { DEFAULT_TITLE, getLiveForm, type FormRow } from "@/lib/forms/server";

/** The public page for one form: the form itself, or a friendly "coming soon" / "closed" message. */
export async function LiveFormPage({ slug, form }: { slug: string; form?: FormRow | null }) {
  const [live, news] = await Promise.all([getLiveForm(slug).catch(() => null), getPublishedAnnouncements(2).catch(() => [])]);
  const closed = !!form?.archived;
  const heading = live ? "Share your feedback" : closed ? "Feedback form closed" : "Feedback form coming soon";
  return (
    <SiteShell>
      <PageHeader illustration eyebrow="Feedback" title={heading} intro={live ? "Tell us what is working and what could be better. Your answers go straight to The Stoplight Approach team." : closed ? "This form is no longer taking answers. Thank you to everyone who took part." : "We are getting things ready. Please check back shortly."} />
      <section className="mx-auto max-w-3xl px-4 pb-28 pt-10 sm:px-6">
        <AnnouncementStrip items={news} />
        {live ? (
          <>
            <div className="mb-6">
              <h2 className="text-2xl">{live.ver.title || live.form.title || DEFAULT_TITLE}</h2>
              {live.ver.intro && <p className="mt-2 whitespace-pre-line text-ink-soft">{live.ver.intro}</p>}
              {live.source && <a href={`/api/form-pdf?form=${encodeURIComponent(live.form.slug ?? live.form.id)}`} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-forest-700 underline underline-offset-2"><Download className="h-4 w-4" aria-hidden /> Download a printable PDF copy<span className="sr-only"> (opens in a new tab)</span></a>}
            </div>
            <FeedbackForm versionId={live.ver.id} questions={live.questions} />
          </>
        ) : <ComingSoon closed={closed} />}
      </section>
    </SiteShell>
  );
}
