"use client";
import { useActionState, useState } from "react";
import { FileUp } from "lucide-react";
import { SubmitButton, type ActionResult } from "@/components/admin/ui";
import { uploadPdf } from "./actions";

const MAX_MB = 5;
const isRedirect = (e: unknown) => String((e as { digest?: unknown })?.digest ?? "").startsWith("NEXT_REDIRECT");

/**
 * Wraps the server action so that a failure BEFORE the app answers (hosting firewall 403, proxy,
 * sleeping free server, lost connection) is reported as a system problem instead of a blank error page.
 */
async function run(prev: ActionResult, fd: FormData): Promise<ActionResult> {
  try {
    return await uploadPdf(prev, fd);
  } catch (e) {
    if (isRedirect(e)) throw e;
    console.error("[upload] request failed before the app answered", e);
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    if (offline) return { error: "CONNECTION PROBLEM (NET-OFFLINE): Your device is offline, so nothing was sent. Reconnect and try again. Your PDF is not the problem." };
    return {
      error:
        "SYSTEM PROBLEM, not your PDF (HOST-BLOCKED): the website's host did not give a normal answer, so the upload never reached the app (the browser console usually shows “403” here). " +
        "Try once: wait a minute (a free Render server may be waking up), reload the page, and upload again. If it repeats, check the Render “Logs” tab for this upload: " +
        "if no request appears there, the host or its firewall blocked it, and the app code is not at fault.",
    };
  }
}

export function UploadPdfForm({ hasDraft }: { hasDraft: boolean }) {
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
      <div>
        <label htmlFor="pdf" className="label">PDF file <span className="font-normal text-ink-mute">(up to {MAX_MB} MB)</span></label>
        <input id="pdf" name="pdf" type="file" accept="application/pdf,.pdf" required onChange={(e) => check(e.target.files?.[0])} className="field file:mr-3 file:rounded-md file:border-0 file:bg-forest-600 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white" />
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="offer" className="mt-0.5 h-4 w-4 accent-forest-700" /><span>Also offer the original PDF as a printable download on the feedback page</span></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="publishNow" className="mt-0.5 h-4 w-4 accent-forest-700" /><span>Publish straight away <span className="text-ink-mute">(otherwise it is saved as a draft for you to check first, which we recommend)</span></span></label>
      {hasDraft && <p className="rounded-lg bg-clay-50 px-3 py-2 text-xs text-clay-900">You have an unpublished draft. Importing replaces it. The live form is not affected.</p>}
      <SubmitButton className="btn-primary" pendingText="Reading the PDF…"><FileUp className="h-4 w-4" aria-hidden /> Import PDF</SubmitButton>
      {(clientError || state?.error) && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">{clientError ?? state?.error}</p>}
      {!clientError && state?.ok && <p className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800" role="status">{state.ok}</p>}
    </form>
  );
}
