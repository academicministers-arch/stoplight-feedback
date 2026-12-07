"use client";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

/** Shown if something unexpected fails while a page is loading. The details are never shown to visitors. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("[page error]", error.digest ?? error.message); }, [error]);
  return (
    <main id="main" className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-clay-50 text-clay-700"><RotateCcw className="h-8 w-8" aria-hidden /></span>
      <h1 className="mt-6 text-3xl sm:text-4xl">Something went wrong</h1>
      <p className="mt-4 text-lg leading-8 text-ink-soft">Sorry about that. Please try again. If it keeps happening, email info@thestoplightapproach.org.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="btn-primary rounded-full px-7">Try again</button>
        <a href="/" className="btn-outline rounded-full px-7">Back to home</a>
      </div>
    </main>
  );
}
