import { getAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Tiny "am I still signed in?" check. The upload form calls it after a failed upload so it can tell an
 * expired session apart from a sleeping server. Reveals nothing beyond signed-in / not signed-in.
 */
export async function GET() {
  const admin = await getAdmin();
  return Response.json({ signedIn: !!admin }, { status: admin ? 200 : 401, headers: { "Cache-Control": "no-store" } });
}
