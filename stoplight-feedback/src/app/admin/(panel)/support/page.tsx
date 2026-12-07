import { desc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { supportConversations } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { fmtDate, safeJson } from "@/lib/utils";
import { ConfirmAction } from "@/components/admin/ui";
import { deleteConversation } from "./actions";

export const metadata = { title: "Support chats" };

export default async function SupportChats() {
  const me = await requireAdmin();
  const rows = await db.select().from(supportConversations).orderBy(desc(supportConversations.updatedAt)).limit(50);
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl">Support chats</h1><p className="text-sm text-ink-mute">Conversations visitors had with the help chat. They are anonymous and deleted automatically after 90 days. “Fallback” means the AI was unavailable and a standard reply was sent.</p></div>
      {rows.length === 0 && <div className="card p-10 text-center text-sm text-ink-mute">No chats yet.</div>}
      <div className="space-y-3">
        {rows.map((c) => (
          <details key={c.id} className="card group">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-4 text-sm">
              <span className="font-medium">{c.messageCount} messages</span>
              {c.usedFallback && <span className="rounded-full bg-clay-50 px-2 py-0.5 text-xs font-medium text-clay-800">Fallback used</span>}
              <span className="ml-auto text-xs text-ink-mute">{fmtDate(c.updatedAt)}</span>
            </summary>
            <div className="space-y-2 border-t border-sand-200 p-4">
              {safeJson<{ role: string; content: string }[]>(c.messages, []).map((m, i) => (
                <p key={i} className={`max-w-[85%] whitespace-pre-line rounded-xl px-3 py-2 text-sm ${m.role === "user" ? "ml-auto bg-forest-50" : "bg-sand-100"}`}><span className="block text-[10px] font-semibold uppercase tracking-wide text-ink-mute">{m.role === "user" ? "Visitor" : "Assistant"}</span>{m.content}</p>
              ))}
              {me.canWrite && <div className="pt-2"><ConfirmAction action={deleteConversation} fields={{ id: c.id }} label="Delete chat" title="Delete this chat?" description="The conversation will be permanently removed." confirmLabel="Delete" danger className="btn-outline btn-sm !border-red-300 !text-red-800" /></div>}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
