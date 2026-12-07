import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { StoplightMark } from "@/components/site/Logo";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell>
      <section className="mx-auto flex min-h-[60vh] max-w-3xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
        <StoplightMark className="h-24 w-auto" lit="red" />
        <p className="eyebrow mt-6">Error 404</p>
        <h1 className="mt-3 text-3xl sm:text-5xl">Stop: this page is not here</h1>
        <p className="mt-4 max-w-xl text-lg leading-8 text-ink-soft">We could not find the page you were looking for. It may have moved, or the address may have a typo.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary rounded-full px-7">Back to home</Link>
          <Link href="/feedback" className="btn-clay rounded-full px-7">Give feedback</Link>
        </div>
      </section>
    </SiteShell>
  );
}
