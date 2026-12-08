import Link from "next/link";
import { Mail } from "lucide-react";
import { CONTACT } from "@/lib/contact";
import { StoplightMark } from "./Logo";

/** Shown wherever a feedback form would be, until an admin publishes one. `closed` is for a form that has finished (archived). */
export function ComingSoon({ closed = false }: { closed?: boolean }) {
  return (
    <section className="card mx-auto flex max-w-2xl flex-col items-center gap-6 p-8 text-center sm:p-12" aria-labelledby="soon-title">
      <StoplightMark className="h-28 w-auto" lit={closed ? "red" : "orange"} />
      <div>
        <p className="eyebrow">{closed ? "Thank you for taking part" : "Slow down, we are nearly there"}</p>
        <h2 id="soon-title" className="mt-2 text-3xl sm:text-4xl">{closed ? "This feedback form is closed" : "Feedback form coming soon"}</h2>
        <p className="mx-auto mt-3 max-w-md text-ink-soft">{closed ? "This form is no longer taking answers. If you still want to tell us something, please email the team." : "We are getting our feedback form ready. Please check back shortly. We cannot wait to hear what you think."}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn-primary rounded-full px-7">Back to home</Link>
        <a href={`mailto:${CONTACT.email}`} className="btn-outline rounded-full px-7"><Mail className="h-4 w-4" aria-hidden /> Email the team</a>
      </div>
    </section>
  );
}
