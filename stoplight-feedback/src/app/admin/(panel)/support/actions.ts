"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { supportConversations } from "@/lib/db/schema";
import { assertAdmin } from "@/lib/auth";
import type { ActionResult } from "@/components/admin/ui";

export async function deleteConversation(_: ActionResult, fd: FormData): Promise<ActionResult> {
  try { await assertAdmin("admin"); } catch (e) { return { error: (e as Error).message }; }
  await db.delete(supportConversations).where(eq(supportConversations.id, String(fd.get("id"))));
  revalidatePath("/admin/support");
  return undefined;
}
