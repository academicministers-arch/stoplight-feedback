import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { aiConfigured, aiModel } from "@/lib/ai";
import { getKnowledge, DEFAULT_KNOWLEDGE } from "@/lib/knowledge";
import { getDbUsage } from "@/lib/db-usage";
import { ActionForm, SubmitButton } from "@/components/admin/ui";
import { changePassword, saveKnowledge } from "./actions";

export const metadata = { title: "Settings" };

const Status = ({ ok, label, note }: { ok: boolean; label: string; note: string }) => (
  <li className="flex items-start gap-3 py-2.5 text-sm">{ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" aria-label="Connected" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-clay-600" aria-label="Not connected" />}<div><p className="font-medium">{label}</p><p className="text-xs text-ink-mute">{note}</p></div></li>
);

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [usage, knowledge] = await Promise.all([me.canWrite ? getDbUsage() : null, getKnowledge()]);
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl">Settings</h1></div>

      {usage && (
        <section className="card p-5" aria-label="Database usage">
          <h2 className="font-sans text-sm font-semibold">Database usage</h2>
          {usage.level === "critical" && <p className="mt-3 flex gap-2 rounded-lg bg-stop-50 px-3 py-2 text-sm text-stop-800" role="alert"><AlertTriangle className="h-4 w-4 shrink-0" />Storage is almost full. On the Turso Free plan the database stops working when a limit is reached. Upgrade your Turso plan or delete old data now.</p>}
          {usage.level === "warning" && <p className="mt-3 flex gap-2 rounded-lg bg-clay-50 px-3 py-2 text-sm text-clay-900" role="alert"><AlertTriangle className="h-4 w-4 shrink-0" />Storage is above 80% of the free limit. Plan to upgrade your Turso plan or remove old data.</p>}
          <p className="mt-3 text-sm">{usage.sizeMb === null ? "Storage size is not available." : <>Using <strong>{usage.sizeMb.toFixed(2)} MB</strong> of about {(usage.limitMb / 1024).toFixed(0)} GB ({usage.pct!.toFixed(2)}%).</>}</p>
          {usage.pct !== null && <div className="mt-2 h-2 overflow-hidden rounded-full bg-sand-200" role="progressbar" aria-valuenow={Math.round(usage.pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used"><div className={`h-full ${usage.level === "ok" ? "bg-forest-600" : "bg-clay-600"}`} style={{ width: `${Math.max(1, Math.min(100, usage.pct))}%` }} /></div>}
          <p className="mt-3 text-xs text-ink-mute">Turso Free allows 500 million row reads and 10 million row writes per month, and the database is blocked if any limit is exceeded without upgrading. This app avoids polling and uses indexed, paginated queries, but monthly read and write totals are only shown in your Turso dashboard, so check it occasionally.</p>
          <details className="mt-3 text-sm"><summary className="cursor-pointer text-forest-700">Records stored</summary><ul className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 text-xs sm:grid-cols-3">{usage.rows.map((r) => <li key={r.table} className="flex justify-between"><span className="text-ink-mute">{r.table}</span><span className="tabular-nums">{r.n}</span></li>)}</ul></details>
        </section>
      )}

      <section className="card p-5" aria-label="Integrations">
        <h2 className="font-sans text-sm font-semibold">Connections</h2>
        <ul className="mt-1 divide-y divide-sand-200">
          <Status ok label="Turso database" note="Connected (this page loaded from it)." />
          <Status ok={aiConfigured()} label="Groq AI" note={aiConfigured() ? `Model: ${aiModel()}` : "Add GROQ_API_KEY. Until then the chat widget uses standard replies and summaries are unavailable."} />
        </ul>
        <p className="mt-2 text-xs text-ink-mute">Keys are set in your hosting environment and are never shown here.</p>
      </section>

      {me.canWrite && (
        <section className="card p-5" aria-label="Chat knowledge">
          <h2 className="font-sans text-sm font-semibold">What the help chat knows</h2>
          <p className="mt-1 text-sm text-ink-soft">The assistant answers only from this text (plus published announcements). Keep it factual: if a price, hour or policy is not written here, the assistant will say it cannot confirm it and send the visitor to your team. Clear the box and save to restore the built-in text.</p>
          <ActionForm action={saveKnowledge} className="mt-3"><label htmlFor="k" className="sr-only">Chat knowledge</label><textarea id="k" name="knowledge" rows={16} maxLength={8000} defaultValue={knowledge === DEFAULT_KNOWLEDGE ? DEFAULT_KNOWLEDGE : knowledge} className="field font-mono text-xs" /><div className="mt-3"><SubmitButton>Save</SubmitButton></div></ActionForm>
        </section>
      )}

      <section className="card p-5" aria-label="Change password">
        <h2 className="font-sans text-sm font-semibold">Change your password</h2>
        <ActionForm action={changePassword} className="mt-4 grid max-w-md gap-4">
          <div><label htmlFor="cur" className="label">Current password</label><input id="cur" name="current" type="password" required autoComplete="current-password" className="field" /></div>
          <div><label htmlFor="nx" className="label">New password</label><input id="nx" name="next" type="password" required minLength={12} autoComplete="new-password" className="field" /><p className="hint">At least 12 characters with letters and numbers.</p></div>
          <div><label htmlFor="cf" className="label">Confirm new password</label><input id="cf" name="confirm" type="password" required autoComplete="new-password" className="field" /></div>
          <div><SubmitButton>Change password</SubmitButton></div>
        </ActionForm>
      </section>
    </div>
  );
}
