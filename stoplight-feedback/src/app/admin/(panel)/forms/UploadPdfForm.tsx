"use client";
import { useActionState, useState } from "react";
import { FileUp } from "lucide-react";
import { SubmitButton, type ActionResult } from "@/components/admin/ui";
import { uploadPdf } from "./actions";
import { AUDIENCES } from "@/lib/forms/slug";

const MAX_MB = 5;
const isRedirect = (e: unknown) => String((e as { digest?: unknown })?.digest ?? "").startsWith("NEXT_REDIRECT");

/** Ask a tiny endpoint for its HTTP status. Returns null if there was no answer at all (asleep, offline, timed out). */
async function probe(path: string, timeoutMs: number): Promise<number | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(path, { cache: "no-store", credentials: "same-origin", signal: ctl.signal });
    return r.status;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Wraps the server action so that a failure BEFORE the app answers is reported with its most likely
 * real cause instead of one catch-all message. After a failure it checks /api/admin/session to tell apart:
 * an expired sign-in (401), a sleeping or restarting server (no answer / 5xx), a host firewall block (403),
 * and a server that is awake but dropped this particular upload.
 */
async function run(prev: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    return await uploadPdf(prev, fd);
  } catch (e) {
    if (isRedirect(e)) throw e;
    console.error("[upload] request failed before the app answered", e);
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    if (offline) return { error: "CONNECTION PROBLEM (NET-OFFLINE): Your device is offline, so nothing was sent. Reconnect and try again. Your PDF is not the problem." };

    const msg = String((e as Error)?.message ?? e);
    if (/server action/i.test(msg) && /(find|not found|unknown|invalid)/i.test(msg)) {
      return { error: "PAGE OUT OF DATE (STALE-PAGE): the website was updated while this page was open. Reload the page (Ctrl+Shift+R) and upload again. Your PDF is not the problem." };
    }

    const status = await probe("/api/admin/session", 8000);
    if (status === 401) {
      return { error: "SESSION EXPIRED (SESSION-EXPIRED): you were signed out, so the upload was refused. Sign in again, then upload the PDF again. Your PDF is not the problem." };
    }
    if (status === 403) {
      return { error: "SYSTEM PROBLEM, not your PDF (HOST-BLOCKED): the website's host or firewall refused the request with a 403 before it reached the app. Check the Render “Logs” tab: if nothing appears for this upload, the block is at the host. Meanwhile you can build the form with “Start from scratch”." };
    }
    if (status === null || status >= 500) {
      return { error: "SERVER NOT READY (SERVER-WAKING): the website did not answer. A free Render server sleeps when idle and takes about a minute to wake. Wait a minute, reload the page, and upload again. Your PDF is not the problem." };
    }
    return {
      error:
        "UPLOAD DROPPED (UPLOAD-DROPPED): the website is awake and you are signed in, but this upload did not get through. " +
        "Most often the server restarted while reading the file (free servers have little memory) or the host blocked the file body. " +
        "Try a smaller or simpler PDF (Print → Save as PDF), and check the Render “Logs” tab for a restart or out-of-memory line at this time. " +
        "Meanwhile you can build the form with “Start from scratch”.",
    };
  }
}

/** Without a formId the PDF becomes a brand new form (name and audience are asked for). With a formId it replaces that form's draft. */
export function UploadPdfForm({ hasDraft = false, formId }: { hasDraft?: boolean; formId?: string }) {
  const [state, action] = useActionState(run, undefined);
  const [clientError, setClientError] = useState<string | null>(null);

  function check(file: File | undefined) {
    if (!file) return setClientError(null);
    if (!/\.pdf$/i.test(file.name) && file.type !== "application/pdf") return setClientError(`PDF FILE PROBLEM (FILE-NOT-PDF): “${file.name.slice(0, 60)}” is not a PDF. Use “Save as PDF” from Word or Google Docs, then choose that file.`);
    if (file.size === 0) return setClientError("PDF FILE PROBLEM (FILE-EMPTY): this file is empty (0 KB). Choose the PDF again.");
    if (file.size > MAX_MB * 1048576) return setClientError(`PDF FILE PROBLEM (FILE-TOO-BIG): this file is ${(file.size / 1048576).toFixed(1)} MB and the limit is ${MAX_MB} MB. Compress it or remove images.`);
    setClientError(null);
  }

  return (
    <form
      action={action}
      className="mt-4 space-y-3"
      encType="multipart/form-data"
      onSubmit={(e) => { if (clientError) e.preventDefault(); }}
    >
      {formId ? <input type="hidden" name="formId" value={formId} /> : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label htmlFor="pdf-title" className="label">Name of the new form <span className="font-normal text-ink-mute">(optional)</span></label><input id="pdf-title" name="title" maxLength={120} placeholder="Taken from the PDF if left empty" className="field" /></div>
          <div><label htmlFor="pdf-audience" className="label">Who is it for?</label><select id="pdf-audience" name="audience" className="field" defaultValue=""><option value="">Not set</option>{AUDIENCES.map((a) => <option key={a}>{a}</option>)}</select></div>
        </div>
      )}
      <div>
        <label htmlFor="pdf" className="label">PDF file <span className="font-normal text-ink-mute">(up to {MAX_MB} MB)</span></label>
        <input id="pdf" name="pdf" type="file" accept="application/pdf,.pdf" required onChange={(e) => check(e.target.files?.[0])} className="field file:mr-3 file:rounded-md file:border-0 file:bg-forest-600 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white" />
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="offer" className="mt-0.5 h-4 w-4 accent-forest-700" /><span>Also offer the original PDF as a printable download on the feedback page</span></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="publishNow" className="mt-0.5 h-4 w-4 accent-forest-700" /><span>Publish straight away <span className="text-ink-mute">(otherwise it is saved as a draft for you to check first, which we recommend)</span></span></label>
      {hasDraft && <p className="rounded-lg bg-clay-50 px-3 py-2 text-xs text-clay-900">You have an unpublished draft. Importing replaces it. The live form is not affected.</p>}
      <SubmitButton className="btn-primary" pendingText="Reading the PDF…"><FileUp className="h-4 w-4" aria-hidden /> {formId ? "Import PDF" : "Create form from PDF"}</SubmitButton>
      {(clientError || state?.error) && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{clientError ?? state?.error}</p>}
      {!clientError && state?.ok && <p className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800" role="status">{state.ok}</p>}
    </form>
  );
}
