"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Shows the public link of a form and copies the full address (with the website's own domain) in one click. */
export function CopyLink({ path, label = "Copy link" }: { path: string; label?: string }) {
  const [done, setDone] = useState(false);
  async function copy() {
    const url = `${window.location.origin}${path}`;
    try { await navigator.clipboard.writeText(url); }
    catch { const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch { /* ignore */ } t.remove(); }
    setDone(true); setTimeout(() => setDone(false), 2000);
  }
  return <button type="button" onClick={copy} className="btn-outline btn-sm">{done ? <><Check className="h-3.5 w-3.5 text-forest-700" aria-hidden /> Copied</> : <><Copy className="h-3.5 w-3.5" aria-hidden /> {label}</>}</button>;
}
