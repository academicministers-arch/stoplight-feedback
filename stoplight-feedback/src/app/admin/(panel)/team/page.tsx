import { asc } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { adminUsers } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/auth";
import { fmtDate } from "@/lib/utils";
import { ActionForm, SubmitButton } from "@/components/admin/ui";
import { changeRole, createUser, resetUserPassword, setUserActive } from "./actions";

export const metadata = { title: "Team" };
const ROLE_HELP = "Owner: everything, including managing the team. Admin: manage feedback, the form and announcements. Viewer: read-only, without respondents’ contact details.";

export default async function Team() {
  const me = await requireAdmin("owner");
  const users = await db.select().from(adminUsers).orderBy(asc(adminUsers.createdAt));
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl">Team</h1><p className="text-sm text-ink-mute">{ROLE_HELP}</p></div>
      <section className="card p-5" aria-label="Add a team member">
        <h2 className="font-sans text-sm font-semibold">Add a team member</h2>
        <ActionForm action={createUser} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="n" className="label">Name</label><input id="n" name="name" required className="field" /></div>
          <div><label htmlFor="e" className="label">Email</label><input id="e" name="email" type="email" required className="field" /></div>
          <div><label htmlFor="r" className="label">Role</label><select id="r" name="role" defaultValue="admin" className="field"><option value="admin">Admin</option><option value="viewer">Viewer</option><option value="owner">Owner</option></select></div>
          <div><label htmlFor="p" className="label">Temporary password</label><input id="p" name="password" type="password" minLength={12} required autoComplete="new-password" className="field" /><p className="hint">At least 12 characters with letters and numbers.</p></div>
          <div className="sm:col-span-2"><SubmitButton>Create account</SubmitButton></div>
        </ActionForm>
      </section>
      <section className="space-y-3" aria-label="Team members">
        {users.map((u) => (
          <article key={u.id} className="card p-4">
            <div className="flex flex-wrap items-center gap-3"><p className="font-medium">{u.name}{u.id === me.id && <span className="ml-2 text-xs font-normal text-ink-mute">(you)</span>}</p><p className="text-sm text-ink-mute">{u.email}</p>{!u.active && <span className="rounded-full bg-sand-200 px-2 py-0.5 text-xs font-medium">Deactivated</span>}<p className="ml-auto text-xs text-ink-mute">Last sign-in {u.lastLoginAt ? fmtDate(u.lastLoginAt) : "never"}</p></div>
            {u.id !== me.id && (
              <div className="mt-3 flex flex-wrap items-start gap-3 border-t border-sand-200 pt-3">
                <ActionForm action={changeRole} className="flex items-center gap-2"><input type="hidden" name="id" value={u.id} /><label htmlFor={`r${u.id}`} className="sr-only">Role for {u.name}</label><select id={`r${u.id}`} name="role" defaultValue={u.role} className="field !w-auto !py-1.5"><option value="owner">Owner</option><option value="admin">Admin</option><option value="viewer">Viewer</option></select><SubmitButton className="btn-outline btn-sm">Change role</SubmitButton></ActionForm>
                <ActionForm action={resetUserPassword} className="flex items-center gap-2"><input type="hidden" name="id" value={u.id} /><label htmlFor={`p${u.id}`} className="sr-only">New password for {u.name}</label><input id={`p${u.id}`} name="password" type="password" minLength={12} placeholder="New password" autoComplete="new-password" className="field !w-44 !py-1.5" /><SubmitButton className="btn-outline btn-sm">Reset password</SubmitButton></ActionForm>
                <ActionForm action={setUserActive}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="active" value={u.active ? "0" : "1"} /><SubmitButton className="btn-outline btn-sm">{u.active ? "Deactivate" : "Reactivate"}</SubmitButton></ActionForm>
              </div>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}
