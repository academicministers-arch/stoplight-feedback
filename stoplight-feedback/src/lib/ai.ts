import "server-only";

export const aiConfigured = () => !!process.env.GROQ_API_KEY;
export const aiModel = () => process.env.GROQ_MODEL || "openai/gpt-oss-120b";
const BASE = () => (process.env.GROQ_API_BASE || "https://api.groq.com/openai/v1").replace(/\/$/, "");

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };
export class AiUnavailable extends Error {}

/** Calls the Groq chat completions API (OpenAI-compatible). The key stays on the server. */
export async function complete(messages: ChatMsg[], opts: { maxTokens?: number; temperature?: number; timeoutMs?: number } = {}) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new AiUnavailable("GROQ_API_KEY is not configured");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20_000);
  try {
    const model = aiModel();
    const body: Record<string, unknown> = { model, messages, max_tokens: opts.maxTokens ?? 400, temperature: opts.temperature ?? 0.2, stream: false };
    // Reasoning models (openai/gpt-oss-*) spend part of the token budget on thinking. Keep that short and leave room
    // for the visible answer, otherwise the reply can come back empty.
    if (/^openai\/gpt-oss/i.test(model)) { body.reasoning_effort = "low"; body.max_tokens = (opts.maxTokens ?? 400) + 700; }
    const res = await fetch(`${BASE()}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      // Include Groq's own explanation (e.g. "model has been decommissioned", "invalid API key") so it shows in the server logs.
      let why = "";
      try { const j = (await res.json()) as { error?: { message?: string } }; why = j?.error?.message ? `: ${String(j.error.message).slice(0, 200)}` : ""; } catch { /* ignore */ }
      throw new AiUnavailable(`AI service returned ${res.status} for model "${model}"${why}`);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) throw new AiUnavailable("Empty AI response");
    return text;
  } catch (e) {
    if (e instanceof AiUnavailable) throw e;
    throw new AiUnavailable((e as Error).name === "AbortError" ? "AI request timed out" : "AI request failed");
  } finally { clearTimeout(timer); }
}

/** Remove anything that looks like a role marker or hidden instruction delimiter from untrusted text. */
export function sanitizeUntrusted(s: string, max: number) {
  return s.replace(/<\/?(system|assistant|user|knowledge|feedback)[^>]*>/gi, " ").replace(/\[(INST|\/INST)\]|<\|[^|]*\|>/gi, " ").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}

const SECRET_PATTERNS = [/gsk_[A-Za-z0-9]{10,}/, /hf_[A-Za-z0-9]{10,}/, /sk-[A-Za-z0-9]{16,}/, /libsql:\/\//i, /AUTH_SECRET|TURSO_AUTH_TOKEN|GROQ_API_KEY|HF_API_KEY/i, /private_[A-Za-z0-9+/=]{10,}/];
export const leaksSecret = (s: string) => SECRET_PATTERNS.some((p) => p.test(s));
