"use client";
import { useEffect, useRef, useState } from "react";
import { CONTACT } from "@/lib/contact";
import { MailIcon } from "./BrandIcons";

type Msg = { role: "user" | "assistant"; content: string };
const GREETING = "Hello! Welcome to The Stoplight Approach feedback site. Ask me anything about sharing your feedback or about our work.";

function sessionId() {
  try {
    let id = sessionStorage.getItem("slt-chat");
    if (!id) { id = crypto.randomUUID(); sessionStorage.setItem("slt-chat", id); }
    return id;
  } catch { return crypto.randomUUID(); }
}

/** Floating support chat. Fixed bottom-right; a bottom sheet on phones. Pages keep bottom padding so it never covers a form's buttons. */
export function SupportWidget() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unread, setUnread] = useState(true);
  const sid = useRef<string>("");
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { sid.current = sessionId(); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs, busy, open]);
  useEffect(() => { if (open) { setUnread(false); setTimeout(() => input.current?.focus(), 50); } }, [open]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    if (open) document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [open]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    if (t.length > 600) { setError("Please keep your message under 600 characters."); return; }
    const next: Msg[] = [...msgs, { role: "user", content: t }];
    setMsgs(next); setText(""); setBusy(true); setError(null);
    try {
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: sid.current || sessionId(), messages: next }), signal: AbortSignal.timeout(40_000) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      setMsgs([...next, { role: "assistant", content: data.reply }]);
    } catch (err) {
      const m = (err as Error).message, n = (err as Error).name;
      setError(m === "Failed to fetch" ? "We could not connect. Please check your internet and try again." : n === "TimeoutError" || n === "AbortError" ? "The assistant took too long to reply. Please try again, or email the team." : m);
    } finally { setBusy(false); }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Open the help chat"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-50 flex min-h-12 items-center rounded-full bg-forest-800 px-6 text-[11px] font-semibold uppercase tracking-[.16em] text-white shadow-soft transition hover:bg-forest-700 focus-visible:outline">
        Chat with us
        {unread && <span className="absolute right-1 top-1 h-3 w-3 rounded-full border-2 border-white bg-clay-400" aria-hidden />}
      </button>
    );
  }

  return (
    <section role="dialog" aria-label="Help chat" className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] animate-sheet flex-col overflow-hidden rounded-t-3xl border border-sand-200 bg-white shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[34rem] sm:w-[22rem] sm:rounded-3xl">
      <header className="flex items-center gap-3 bg-forest-800 px-4 py-3 text-white">
        <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">The Stoplight Approach Help</p><p className="text-xs text-forest-100">Automated assistant</p></div>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-white/15" aria-label="Minimise chat">Minimise</button>
        <button type="button" onClick={() => { setOpen(false); setMsgs([]); setError(null); }} className="rounded-lg px-2 py-1.5 text-xs font-semibold hover:bg-white/15" aria-label="Close chat and clear conversation">Close</button>
      </header>

      <div className="min-h-40 flex-1 space-y-3 overflow-y-auto bg-sand-50 p-4" role="log" aria-live="polite" aria-label="Conversation">
        <Bubble role="assistant">{GREETING}</Bubble>
        {msgs.map((m, i) => <Bubble key={i} role={m.role}>{m.content}</Bubble>)}
        {busy && <div className="flex items-center gap-2 text-xs text-ink-mute" role="status">Typing…</div>}
        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p>}
        <div ref={end} />
      </div>

      <div className="border-t border-sand-200 bg-white p-3">
        <a href={`mailto:${CONTACT.email}`} className="mb-2 flex min-h-10 items-center justify-center gap-2 rounded-xl bg-clay-500 px-2 text-xs font-semibold text-forest-900 hover:bg-clay-400"><span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-white shadow-sm"><MailIcon className="h-4 w-4" aria-hidden /></span>Email the team</a>
        <form onSubmit={send} className="flex gap-2">
          <label htmlFor="chat-input" className="sr-only">Your message</label>
          <input id="chat-input" ref={input} value={text} onChange={(e) => setText(e.target.value)} maxLength={600} placeholder="Type your question…" autoComplete="off" className="field !py-2" />
          <button type="submit" disabled={busy || !text.trim()} className="btn-primary !min-h-0 !px-3" aria-label="Send message">Send</button>
        </form>
        <p className="mt-2 text-[11px] leading-snug text-ink-mute">Automated answers may be incomplete. Please do not share passwords or personal details. Chats are stored for up to 90 days to improve support.</p>
      </div>
    </section>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  return <div className={role === "user" ? "ml-auto max-w-[85%] whitespace-pre-line rounded-2xl rounded-br-md bg-forest-700 px-3.5 py-2 text-sm text-white" : "max-w-[85%] whitespace-pre-line rounded-2xl rounded-bl-md bg-white px-3.5 py-2 text-sm text-ink shadow-soft ring-1 ring-sand-200"}>{children}</div>;
}
