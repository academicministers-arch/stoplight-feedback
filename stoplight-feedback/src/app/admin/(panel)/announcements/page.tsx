import { desc } from "drizzle-orm";
import { Megaphone } from "lucide-react";
import { db } from "@/lib/db/client";
import { announcements } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { fmtDate } from "@/lib/utils";
import { ActionForm, ConfirmAction, SubmitButton } from "@/components/admin/ui";
import { deleteAnnouncement, saveAnnouncement, setAnnouncementActive } from "./actions";

export const metadata = { title: "Announcements" };
const toLocalInput = (d: Date | null) => (d ? new Date(d.getTime() + (Number(process.env.BUSINESS_UTC_OFFSET_HOURS ?? 3) || 0) * 3600_000).toISOString().slice(0, 16) : "");

function Fields({ a, w }: { a?: typeof announcements.$inferSelect; w: boolean }) {
  const k = a?.id ?? "new";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {a && <input type="hidden" name="id" value={a.id} />}
      <div className="sm:col-span-2"><label htmlFor={`t-${k}`} className="label">Title</label><input id={`t-${k}`} name="title" required maxLength={120} defaultValue={a?.title} disabled={!w} className="field" /></div>
      <div className="sm:col-span-2"><label htmlFor={`d-${k}`} className="label">Description</label><textarea id={`d-${k}`} name="description" required rows={4} maxLength={1000} defaultValue={a?.description} disabled={!w} className="field" /></div>
      <div><label htmlFor={`p-${k}`} className="label">Publish on <span className="font-normal text-ink-mute">(optional, leave empty for now)</span></label><input id={`p-${k}`} name="publishAt" type="datetime-local" defaultValue={toLocalInput(a?.publishAt ?? null)} disabled={!w} className="field" /></div>
      <div className="flex flex-wrap gap-5 self-end text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={a?.active ?? false} disabled={!w} className="h-4 w-4 accent-forest-700" /> Published (visible on the website)</label>
      </div>
      {w && <div className="sm:col-span-2"><SubmitButton>{a ? "Save changes" : "Create announcement"}</SubmitButton></div>}
    </div>
  );
}

export default async function AnnouncementsAdmin() {
  const me = await requireAdmin();
  const rows = await db.select().from(announcements).orderBy(desc(announcements.createdAt));
  const w = me.canWrite, now = Date.now();
  const status = (a: (typeof rows)[number]) => !a.active ? ["Unpublished", "bg-sand-200"] : a.publishAt && a.publishAt.getTime() > now ? [`Scheduled · ${fmtDate(a.publishAt)}`, "bg-clay-50 text-clay-800"] : ["Live", "bg-forest-50 text-forest-800"];
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl">Announcements</h1><p className="text-sm text-ink-mute">Published announcements appear in the Announcements section of the home page and above the feedback form. Unpublished and scheduled items are never visible to visitors. Announcements are text only.</p></div>
      {w && <section className="card p-5" aria-label="New announcement"><h2 className="flex items-center gap-2 font-sans text-sm font-semibold"><Megaphone className="h-4 w-4" /> New announcement</h2><ActionForm action={saveAnnouncement} className="mt-4"><Fields w={w} /></ActionForm></section>}
      <section aria-label="All announcements" className="space-y-3">
        {rows.length === 0 && <div className="card p-10 text-center text-sm text-ink-mute">No announcements yet.</div>}
        {rows.map((a) => { const [label, cls] = status(a); return (
          <details key={a.id} className="card group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4">
              <span className="font-medium">{a.title}</span><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>
              <span className="ml-auto text-xs text-ink-mute group-open:hidden">Edit</span>
            </summary>
            <div className="border-t border-sand-200 p-5">
              <ActionForm action={saveAnnouncement}><Fields a={a} w={w} /></ActionForm>
              {w && <div className="mt-4 flex flex-wrap gap-2 border-t border-sand-200 pt-4">
                <ActionForm action={setAnnouncementActive}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="active" value={a.active ? "0" : "1"} /><SubmitButton className="btn-outline btn-sm">{a.active ? "Unpublish" : "Publish now"}</SubmitButton></ActionForm>
                <ConfirmAction action={deleteAnnouncement} fields={{ id: a.id }} label="Delete" title="Delete this announcement?" description={`“${a.title}” will be permanently removed.`} confirmLabel="Delete" danger className="btn-outline btn-sm !border-stop-300 !text-stop-700" />
              </div>}
            </div>
          </details>
        ); })}
      </section>
    </div>
  );
}
