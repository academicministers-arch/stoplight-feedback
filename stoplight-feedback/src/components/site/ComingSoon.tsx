import Link from "next/link";
import { Mail } from "lucide-react";
import { CONTACT } from "@/lib/contact";
import { StoplightMark } from "./Logo";

/** Shown wherever the feedback form would be, until an admin publishes one. */
export function ComingSoon() {
  return (
    <section className="card mx-auto flex max-w-2xl flex-col items-center gap-6 p-8 text-center sm:p-12" aria-labelledby="soon-title">
      <StoplightMark className="h-28 w-auto" lit="orange" />
      <div>
        <p className="eyebrow">Slow down, we are nearly there</p>
        <h2 id="soon-title" className="mt-2 text-3xl sm:text-4xl">Feedback form coming soon</h2>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">We are getting our feedback form ready. Please check back shortly. We cannot wait to hear what you think.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary rounded-full px-7">Back to home</Link>
        <a href={`mailto:${CONTACT.email}`} className="btn-outline rounded-full px-7"><Mail className="h-4 w-4" aria-hidden /> Email the team</a>
      </div>
    </section>
  );
}
