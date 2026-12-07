import path from "node:path";
import { lt } from "drizzle-orm";
import { migrate } from "drizzle-orm/libsql/migrator";
import { db } from "./client";
import { supportConversations } from "./schema";

/**
 * Runs on server start: applies migrations (never destructive) and prunes old chats.
 * No feedback form is created here on purpose: until an admin uploads a PDF or builds one in the
 * dashboard, the website shows "Feedback form coming soon".
 */
export async function bootstrap() {
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  // Data retention: support chats older than 90 days are deleted.
  await db.delete(supportConversations).where(lt(supportConversations.updatedAt, new Date(Date.now() - 90 * 86400_000)));
}
