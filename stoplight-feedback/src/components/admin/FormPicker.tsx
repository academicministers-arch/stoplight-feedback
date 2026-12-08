"use client";
import { useRouter, useSearchParams } from "next/navigation";

type Opt = { id: string; title: string; audience: string | null; archived: boolean };

/** Chooses which form the page is about. Keeps the period and other filters when the form changes. */
export function FormPicker({ forms, value, allLabel = "All forms combined", basePath = "/admin", id = "form-picker" }: { forms: Opt[]; value?: string; allLabel?: string; basePath?: string; id?: string }) {
  const router = useRouter();
  const sp = useSearchParams();
  const groups = new Map<string, Opt[]>();
  for (const f of forms) groups.set(f.audience ?? "Other", [...(groups.get(f.audience ?? "Other") ?? []), f]);
  function change(v: string) {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set("form", v); else p.delete("form");
    p.delete("page");
    router.push(`${basePath}${p.toString() ? `?${p}` : ""}`);
  }
  return (
    <div className="min-w-[14rem]">
      <label htmlFor={id} className="label !mb-1 text-xs">Feedback form</label>
      <select id={id} value={value ?? ""} onChange={(e) => change(e.target.value)} className="field">
        <option value="">{allLabel}</option>
        {[...groups].map(([g, items]) => <optgroup key={g} label={g}>{items.map((f) => <option key={f.id} value={f.id}>{f.title}{f.archived ? " (archived)" : ""}</option>)}</optgroup>)}
      </select>
    </div>
  );
}
