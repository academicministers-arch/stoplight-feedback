import { eq, count } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db } from "@/lib/db/client";
import { feedback } from "@/lib/db/schema";
import { endSession, requireAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/admin/Shell";

export const metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  const [{ n }] = await db.select({ n: count() }).from(feedback).where(eq(feedback.reviewStatus, "unreviewed"));
  async function logout() { "use server"; await endSession(); redirect("/admin/login"); }
  return (
    <>
      {/* Applies the saved light/dark choice before the page paints, so there is no flash. */}
      <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('arl-admin-theme')==='dark')document.documentElement.classList.add('adm-dark')}catch(e){}" }} />
      <AdminShell user={{ name: me.name, role: me.role }} unreviewed={n} logout={logout}>{children}</AdminShell>
    </>
  );
}
