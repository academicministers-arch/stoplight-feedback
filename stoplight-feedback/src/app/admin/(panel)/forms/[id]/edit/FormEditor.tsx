"use client";
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, X } from "lucide-react";
import { ActionForm, ConfirmAction, ConfirmLocal, SubmitButton } from "@/components/admin/ui";
import { FeedbackForm } from "@/components/feedback/FeedbackForm";
import { DEFAULT_STAR_LABELS, QUESTION_TYPES, TOPICS, isRating, type QDef } from "@/lib/forms/types";
import { validateDefinition } from "@/lib/forms/logic";
import { discardDraft, publishForm, saveDraft } from "../../actions";

const newKey = () => `q_${crypto.randomUUID().slice(0, 8)}`;
const newOpt = () => ({ value: `o_${crypto.randomUUID().slice(0, 8)}`, label: "" });
const blank = (): QDef => ({ key: newKey(), type: "star_rating", label: "", description: "", required: false, category: null, isOverall: false, config: { scaleLabels: DEFAULT_STAR_LABELS } });

function changes(pub: QDef[], cur: QDef[]) {
  const pm = new Map(pub.map((q) => [q.key, q])), cm = new Map(cur.map((q) => [q.key, q]));
  const removed = pub.filter((q) => !cm.has(q.key));
  const added = cur.filter((q) => !pm.has(q.key));
  const changed = cur.filter((q) => { const o = pm.get(q.key); return o && JSON.stringify([o.label, o.type, o.required, o.config, o.description]) !== JSON.stringify([q.label, q.type, q.required, q.config, q.description]); });
  const typeChanged = changed.filter((q) => pm.get(q.key)!.type !== q.type);
  return { removed, added, changed, typeChanged };
}

export function FormEditor({ formId, readOnly, responses, versionId, hasDraft, live, published, initialTitle, initialIntro, initialQuestions }: {
  formId: string; readOnly: boolean; responses: number; versionId: string; hasDraft: boolean; live: boolean;
  published: QDef[]; initialTitle: string; initialIntro: string; initialQuestions: QDef[];
}) {
  const [qs, setQs] = useState<QDef[]>(initialQuestions);
  const [intro, setIntro] = useState(initialIntro);
  const [title, setTitle] = useState(initialTitle);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const update = (i: number, patch: Partial<QDef>) => { setQs((a) => a.map((q, n) => (n === i ? { ...q, ...patch } : q))); setDirty(true); };
  const setType = (i: number, type: QDef["type"]) => {
    const config = type === "star_rating" ? { scaleLabels: DEFAULT_STAR_LABELS } : type === "numeric_rating" ? { min: 1, max: 10, minLabel: "Poor", maxLabel: "Excellent" } : type === "single_choice" || type === "multiple_choice" ? { options: [newOpt(), newOpt()] } : {};
    update(i, { type, config, isOverall: qs[i].isOverall && (type === "star_rating" || type === "numeric_rating") });
  };
  const move = (i: number, d: -1 | 1) => { setQs((a) => { const b = [...a]; [b[i], b[i + d]] = [b[i + d], b[i]]; return b; }); setDirty(true); };
  const remove = (i: number) => { setQs((a) => a.filter((_, n) => n !== i)); setDirty(true); };
  const setOverall = (i: number) => { setQs((a) => a.map((q, n) => ({ ...q, isOverall: n === i ? !q.isOverall : false }))); setDirty(true); };

  const payload = useMemo(() => JSON.stringify({ title, intro, questions: qs }), [title, intro, qs]);
  const problems = useMemo(() => validateDefinition(qs), [qs]);
  const d = useMemo(() => changes(published, qs), [published, qs]);
  const major = d.removed.length > 0 || d.typeChanged.length > 0;
  const hidden = { payload, formId };

  return (
    <div className="space-y-4">
      <div className="card sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 p-3 lg:top-2">
        <div className="inline-flex rounded-lg bg-sand-100 p-0.5 text-sm" role="tablist">
          {(["edit", "preview"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-md px-4 py-1.5 font-medium capitalize ${tab === t ? "bg-white text-forest-800 shadow-sm" : "text-ink-mute"}`}>{t}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && <span className="text-xs font-medium text-clay-700">Unsaved changes</span>}
          {!readOnly && <>
            <ActionForm action={saveDraft}><input type="hidden" name="payload" value={payload} /><input type="hidden" name="formId" value={formId} /><SubmitButton className="btn-outline btn-sm">Save draft</SubmitButton></ActionForm>
            {hasDraft && <ConfirmAction action={discardDraft} fields={{ formId }} label="Discard draft" title="Discard the draft?" description="Your unpublished changes will be lost. The live form is not affected." confirmLabel="Discard" danger />}
            {problems.length > 0 ? <button className="btn-primary btn-sm" disabled title={problems[0]}>Publish</button> : (
              <ConfirmAction action={publishForm} fields={hidden} className="btn-primary btn-sm" label="Publish" confirmLabel={major ? "Publish major changes" : "Publish"} danger={major} title={major ? "Publish major changes?" : live ? "Publish this version?" : "Publish and go live?"}
                description={<div className="space-y-2">
                  <p>{live ? "Visitors will see this version straight away." : "The feedback page will show this form instead of “coming soon”."}{responses > 0 && ` Your ${responses} existing response${responses === 1 ? "" : "s"} are kept exactly as submitted, with their original questions.`}</p>
                  {d.added.length + d.removed.length + d.changed.length === 0 ? <p>No changes compared with the live form.</p> : <ul className="list-disc space-y-1 pl-5">
                    {d.added.length > 0 && <li>{d.added.length} question{d.added.length === 1 ? "" : "s"} added</li>}
                    {d.removed.length > 0 && <li className="font-medium text-red-800">{d.removed.length} question{d.removed.length === 1 ? "" : "s"} removed: {d.removed.map((q) => `“${q.label}”`).join(", ")}</li>}
                    {d.changed.length > 0 && <li>{d.changed.length} question{d.changed.length === 1 ? "" : "s"} edited{d.typeChanged.length > 0 && ` (${d.typeChanged.length} with a different answer type)`}</li>}
                  </ul>}
                </div>} />
            )}
          </>}
        </div>
      </div>

      {problems.length > 0 && !readOnly && tab === "edit" && (
        <div className="rounded-xl bg-clay-50 px-4 py-3 text-sm text-clay-900 ring-1 ring-clay-200" role="status"><p className="font-semibold">Fix these before publishing:</p><ul className="mt-1 list-disc pl-5">{problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}</ul></div>
      )}

      {tab === "preview" ? (
        <div className="mx-auto max-w-2xl rounded-2xl bg-sand-100 p-4 sm:p-6">
          {qs.length ? <><h2 className="text-xl">{title || "Share your feedback"}</h2>{intro && <p className="mb-4 mt-1 text-sm text-ink-soft">{intro}</p>}<FeedbackForm key={payload} versionId={versionId} questions={qs.filter((q) => q.label.trim())} preview /></> : <p className="text-sm text-ink-mute">Add a question to preview the form.</p>}
        </div>
      ) : (
        <>
          <div className="card grid gap-4 p-4">
            <div><label htmlFor="ftitle" className="label">Form title</label><input id="ftitle" maxLength={120} value={title} disabled={readOnly} placeholder="Share your feedback" onChange={(e) => { setTitle(e.target.value); setDirty(true); }} className="field" /></div>
            <div><label htmlFor="intro" className="label">Introduction shown above the form</label><textarea id="intro" rows={3} maxLength={400} value={intro} disabled={readOnly} onChange={(e) => { setIntro(e.target.value); setDirty(true); }} className="field" /><p className="hint">{intro.length}/400</p></div>
          </div>
          <ol className="space-y-4">
            {qs.map((q, i) => (
              <li key={q.key} className="card p-4 sm:p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-mute">Question {i + 1}{q.config.section && q.config.newPage ? ` · ${q.config.section}` : ""}</p>
                  {!readOnly && <div className="flex gap-1">
                    <button type="button" className="rounded-lg p-2 hover:bg-sand-100 disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move question ${i + 1} up`}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" className="rounded-lg p-2 hover:bg-sand-100 disabled:opacity-30" disabled={i === qs.length - 1} onClick={() => move(i, 1)} aria-label={`Move question ${i + 1} down`}><ArrowDown className="h-4 w-4" /></button>
                    <ConfirmLocal onConfirm={() => remove(i)} ariaLabel={`Delete question ${i + 1}`} className="rounded-lg p-2 text-red-700 hover:bg-red-50" label={<Trash2 className="h-4 w-4" />} title="Delete this question?" description={<>“{q.label || "Untitled question"}” will be removed from the form once you publish. Answers people already gave stay in your records.</>} />
                  </div>}
                </div>
                <fieldset disabled={readOnly} className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2"><label className="label" htmlFor={`l-${q.key}`}>Question text</label><input id={`l-${q.key}`} className="field" value={q.label} maxLength={300} onChange={(e) => update(i, { label: e.target.value })} /></div>
                  <div className="sm:col-span-2"><label className="label" htmlFor={`d-${q.key}`}>Help text <span className="font-normal text-ink-mute">(optional)</span></label><input id={`d-${q.key}`} className="field" value={q.description ?? ""} maxLength={300} onChange={(e) => update(i, { description: e.target.value })} /></div>
                  <div><label className="label" htmlFor={`t-${q.key}`}>Answer type</label><select id={`t-${q.key}`} className="field" value={q.type} onChange={(e) => setType(i, e.target.value as QDef["type"])}>{QUESTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                  <div><label className="label" htmlFor={`c-${q.key}`}>Topic <span className="font-normal text-ink-mute">(for analytics)</span></label><select id={`c-${q.key}`} className="field" value={q.category ?? ""} onChange={(e) => update(i, { category: e.target.value || null })}><option value="">None</option>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select></div>
                  <div className="flex flex-wrap gap-x-6 gap-y-2 sm:col-span-2">
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={q.required} onChange={(e) => update(i, { required: e.target.checked })} /> Required</label>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={!!q.config.newPage} onChange={(e) => update(i, { config: { ...q.config, newPage: e.target.checked || undefined } })} /> Start a new page here</label>
                    {isRating(q.type) && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest-700" checked={q.isOverall} onChange={() => setOverall(i)} /> Use as the overall rating</label>}
                  </div>

                  {q.config.newPage && (
                    <div className="sm:col-span-2"><label className="label" htmlFor={`s-${q.key}`}>Heading for this page <span className="font-normal text-ink-mute">(optional)</span></label><input id={`s-${q.key}`} className="field" value={q.config.section ?? ""} maxLength={80} onChange={(e) => update(i, { config: { ...q.config, section: e.target.value || undefined } })} /></div>
                  )}
                  {q.type === "star_rating" && (
                    <div className="sm:col-span-2"><p className="label">Star labels (1 to 5)</p><div className="grid grid-cols-2 gap-2 sm:grid-cols-5">{DEFAULT_STAR_LABELS.map((_, n) => <input key={n} aria-label={`Label for ${n + 1} star`} className="field !py-1.5 text-xs" maxLength={30} value={q.config.scaleLabels?.[n] ?? DEFAULT_STAR_LABELS[n]} onChange={(e) => { const l = [...(q.config.scaleLabels ?? DEFAULT_STAR_LABELS)]; l[n] = e.target.value; update(i, { config: { ...q.config, scaleLabels: l } }); }} />)}</div></div>
                  )}
                  {q.type === "numeric_rating" && (
                    <div className="grid gap-3 sm:col-span-2 sm:grid-cols-4">
                      <div><label className="label" htmlFor={`mn-${q.key}`}>Lowest</label><input id={`mn-${q.key}`} type="number" className="field" value={q.config.min ?? 1} onChange={(e) => update(i, { config: { ...q.config, min: Number(e.target.value) } })} /></div>
                      <div><label className="label" htmlFor={`mx-${q.key}`}>Highest</label><input id={`mx-${q.key}`} type="number" className="field" value={q.config.max ?? 10} onChange={(e) => update(i, { config: { ...q.config, max: Number(e.target.value) } })} /></div>
                      <div><label className="label" htmlFor={`ml-${q.key}`}>Lowest label</label><input id={`ml-${q.key}`} className="field" value={q.config.minLabel ?? ""} onChange={(e) => update(i, { config: { ...q.config, minLabel: e.target.value } })} /></div>
                      <div><label className="label" htmlFor={`xl-${q.key}`}>Highest label</label><input id={`xl-${q.key}`} className="field" value={q.config.maxLabel ?? ""} onChange={(e) => update(i, { config: { ...q.config, maxLabel: e.target.value } })} /></div>
                    </div>
                  )}
                  {(q.type === "single_choice" || q.type === "multiple_choice") && (
                    <div className="sm:col-span-2"><p className="label">Options</p>
                      <ul className="space-y-2">{(q.config.options ?? []).map((o, n) => (
                        <li key={o.value} className="flex gap-2"><input aria-label={`Option ${n + 1}`} className="field !py-2" value={o.label} maxLength={100} onChange={(e) => update(i, { config: { ...q.config, options: q.config.options!.map((x, m) => (m === n ? { ...x, label: e.target.value } : x)) } })} />
                          <button type="button" className="rounded-lg p-2 text-ink-mute hover:bg-sand-100" aria-label={`Remove option ${n + 1}`} onClick={() => update(i, { config: { ...q.config, options: q.config.options!.filter((_, m) => m !== n) } })}><X className="h-4 w-4" /></button></li>
                      ))}</ul>
                      <button type="button" className="btn-outline btn-sm mt-2" onClick={() => update(i, { config: { ...q.config, options: [...(q.config.options ?? []), newOpt()] } })}><Plus className="h-3.5 w-3.5" /> Add option</button>
                    </div>
                  )}
                </fieldset>
              </li>
            ))}
          </ol>
          {qs.length === 0 && <div className="card p-8 text-center text-sm text-ink-mute">This form has no questions yet.</div>}
          {!readOnly && <button type="button" className="btn-outline" onClick={() => { setQs((a) => [...a, blank()]); setDirty(true); }}><Plus className="h-4 w-4" /> Add question</button>}
        </>
      )}
    </div>
  );
}
