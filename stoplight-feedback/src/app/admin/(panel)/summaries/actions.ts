"use server";
import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { aiConfigured, AiUnavailable } from "@/lib/ai";
import { FOCUS_LABELS, MIN_FOR_RANGE_SUMMARY, summarizeRange, type Focus } from "@/lib/summaries";
import { rateLimit } from "@/lib/rate-limit";
import type { ActionResult } from "@/components/admin/ui";

export async function generateRangeSummary(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let me; try { me = await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  if (!aiConfigured()) return { error: "AI is not configured. Add GROQ_API_KEY to the server environment." };
  if (!rateLimit(`sum:${me.id}`, 30, 60 * 60_000).ok) return { error: "Please wait a little before generating more summaries." };
  const g = (k: string) => String(fd.get(k) ?? "") || undefined;
  const focus = (g("focus") ?? "general") as Focus;
  if (!(focus in FOCUS_LABELS)) return { error: "Choose what to focus on." };
  try {
    const r = await summarizeRange({ from: g("from"), to: g("to"), form: g("form"), focus }, me.id);
    if (r.insufficient) return { error: `Only ${r.insufficient} response${r.insufficient === 1 ? "" : "s"} match. At least ${MIN_FOR_RANGE_SUMMARY} are needed for a meaningful summary. Try a wider date range.` };
  } catch (e) { return { error: e instanceof AiUnavailable ? "The AI service is not responding right now. Please try again shortly." : "Could not create the summary." }; }
  revalidatePath("/admin/summaries");
  return { ok: "Summary created below." };
}
