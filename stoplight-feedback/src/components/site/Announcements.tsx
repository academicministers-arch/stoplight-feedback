import { Megaphone } from "lucide-react";
import type { PublicAnnouncement } from "@/lib/content";
import { fmtDate } from "@/lib/utils";

/** Announcements written by the admin team. Plain text only: line breaks are kept, nothing is interpreted as HTML. */
export function AnnouncementCards({ items }: { items: PublicAnnouncement[] }) {
  if (!items.length) {
    return (
      <div className="card flex items-center gap-4 p-6 text-ink-soft">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sand-100 text-ink-mute"><Megaphone className="h-5 w-5" aria-hidden /></span>
        <p className="text-sm">There are no announcements right now. News from the team will appear here.</p>
      </div>
    );
  }
  const colors = ["border-t-stop-500", "border-t-clay-500", "border-t-forest-600"];
  return (
    <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {items.map((a, i) => (
        <li key={a.id}>
          <article className={`card h-full border-t-4 p-6 ${colors[i % 3]}`}>
            <p className="text-xs font-semibold uppercase tracking-[.14em] text-ink-mute"><time dateTime={a.publishedAt.toISOString()}>{fmtDate(a.publishedAt, false)}</time></p>
            <h3 className="mt-2 text-xl text-ink">{a.title}</h3>
            <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-ink-soft">{a.description}</p>
          </article>
        </li>
      ))}
    </ul>
  );
}

/** A slim notice shown above the feedback form. */
export function AnnouncementStrip({ items }: { items: PublicAnnouncement[] }) {
  if (!items.length) return null;
  return (
    <section aria-label="Announcements" className="mb-8 space-y-3">
      {items.map((a) => (
        <article key={a.id} className="flex gap-3 rounded-2xl border border-clay-200 bg-clay-50 p-4 text-clay-900">
          <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-clay-700" aria-hidden />
          <div><h2 className="text-base font-semibold">{a.title}</h2><p className="mt-0.5 whitespace-pre-line text-sm leading-6">{a.description}</p></div>
        </article>
      ))}
    </section>
  );
}
