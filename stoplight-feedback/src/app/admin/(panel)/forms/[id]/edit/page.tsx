import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { DEFAULT_TITLE, getFormState } from "@/lib/forms/server";
import { FormEditor } from "./FormEditor";

export const metadata = { title: "Edit feedback form" };
type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function EditForm({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const me = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const imported = Number(one("imported")) || 0;
  const s = await getFormState(id);
  if (!s) notFound();
  return (
    <div className="space-y-5">
      <Link href={`/admin/forms/${s.form.id}`} className="inline-flex items-center gap-1.5 text-sm text-ink-soft hover:text-ink"><ArrowLeft className="h-4 w-4" aria-hidden /> Back to {s.form.title}</Link>
      <div><h1 className="text-2xl">Edit questions: {s.form.title}</h1><p className="text-sm text-ink-mute">{s.status === "live" ? `Live: version ${s.pub!.versionNumber}` : s.status === "archived" ? "Archived: closed to new answers" : s.status === "offline" ? `Offline: version ${s.pub!.versionNumber} is published but switched off` : "Not published yet. Visitors see “coming soon”"} · {s.responses} response{s.responses === 1 ? "" : "s"} received</p></div>
      {imported > 0 && (
        <div className="flex gap-3 rounded-xl bg-forest-50 px-4 py-3 text-sm text-forest-900 ring-1 ring-forest-200" role="status">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div><p className="font-semibold">Imported {imported} question{imported === 1 ? "" : "s"} from your PDF as a draft.</p><p className="mt-0.5 text-forest-800">{one("needsfix") ? "It could not be published automatically because some questions need attention (see below). " : ""}Check the wording, answer types and options, use the Preview tab to see how it looks, then press Publish to put it on the website.</p></div>
        </div>
      )}
      <FormEditor formId={s.form.id} readOnly={!me.canWrite || s.status === "archived"} responses={s.responses} versionId={s.draft?.id ?? s.pub?.id ?? "preview"} hasDraft={!!s.draft} live={s.status === "live"}
        published={s.published} initialTitle={s.draft ? s.draft.title ?? "" : s.pub?.title ?? s.form.title ?? DEFAULT_TITLE} initialIntro={s.draft?.intro ?? s.pub?.intro ?? ""} initialQuestions={s.draftQs ?? s.published} />
    </div>
  );
}
