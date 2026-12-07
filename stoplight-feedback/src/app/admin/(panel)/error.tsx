"use client";
export default function AdminError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 max-w-lg p-8 text-center">
      <h1 className="text-xl">Something went wrong</h1>
      <p className="mt-2 text-sm text-ink-soft">The page could not be loaded. Your data is safe. Please try again, and if it keeps happening check the database connection in Settings.</p>
      <button onClick={reset} className="btn-primary mt-5">Try again</button>
    </div>
  );
}
