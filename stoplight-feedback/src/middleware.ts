import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";

/** First gate for /admin/*. Every page and action re-checks the session against the database as well. */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname === "/admin/login" || pathname === "/admin/setup") return NextResponse.next();
  const token = req.cookies.get("slt_admin")?.value;
  const secret = process.env.AUTH_SECRET;
  let ok = false;
  if (token && secret && secret.length >= 32) {
    try { await jwtVerify(token, new TextEncoder().encode(secret), { algorithms: ["HS256"] }); ok = true; } catch { ok = false; }
  }
  if (!ok) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    const res = NextResponse.redirect(url);
    if (token) res.cookies.delete("slt_admin");
    return res;
  }
  return NextResponse.next();
}
export const config = { matcher: ["/admin/:path*"] };
