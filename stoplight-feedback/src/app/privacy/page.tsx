import { SiteShell, PageHeader } from "@/components/site/SiteShell";
import { CONTACT } from "@/lib/contact";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <SiteShell>
      <PageHeader illustration eyebrow="Privacy" title="Your feedback and your privacy" intro="How we use what you share in our feedback form." />
      <section className="mx-auto max-w-3xl px-4 pb-24 pt-10 sm:px-6">
        <div className="card space-y-5 p-6 text-ink-soft sm:p-10">
          <p>The feedback form lets you tell The Stoplight Approach what is working and what could be better, so that we can improve our resources, training and communication.</p>
          <p>Giving your name, email or phone number is optional unless a question says otherwise. If you leave them out, your feedback is anonymous. Please share only what you are comfortable with, and do not include passwords or payment details.</p>
          <p>When you send the form, your answers are stored securely and can be opened only by authorised team members who are signed in to the admin area. We use them to understand common themes and to follow up with you if you asked us to.</p>
          <p>The website may offer a helper chat. Chat messages are stored without your name for up to 90 days to help us improve it.</p>
          <p>To correct or delete feedback you submitted, or to ask any question about it, please email <a className="font-medium text-forest-700 underline" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a> and quote your reference number if you were given one.</p>
        </div>
      </section>
    </SiteShell>
  );
}
