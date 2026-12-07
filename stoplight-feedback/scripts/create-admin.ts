/** Usage: npm run admin:create -- you@example.com "Your Name"   (password is read from ADMIN_PASSWORD or prompted) */
import readline from "node:readline";
import { eq } from "drizzle-orm";
import { db } from "../src/lib/db/client";
import { adminUsers } from "../src/lib/db/schema";
import { bootstrap } from "../src/lib/db/bootstrap";
import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";

const ask = (q: string) => new Promise<string>((r) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); r(a); }); });
(async () => {
  await bootstrap();
  const email = (process.argv[2] || (await ask("Email: "))).trim().toLowerCase();
  const name = process.argv[3] || (await ask("Name: "));
  const password = process.env.ADMIN_PASSWORD || (await ask("Password (min 12 chars, letters and numbers): "));
  if (password.length < 12 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) throw new Error("Password too weak.");
  const [exists] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  if (exists) throw new Error("An administrator with that email already exists.");
  await db.insert(adminUsers).values({ id: randomUUID(), email, name, passwordHash: await bcrypt.hash(password, 12), role: "owner" });
  console.log(`Owner account created for ${email}.`);
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
