// Runs before every page and /api call:
//  1. blocks state-changing /api calls that do not come from this site (CSRF)
//  2. when Supabase is configured: refreshes the session cookie and sends signed-out users to /login (401 for /api)
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const URL = process.env.SUPABASE_URL ?? "";
const ANON = process.env.SUPABASE_ANON_KEY ?? "";
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const PUBLIC = ["/login", "/signup", "/api/auth/login", "/api/auth/signup", "/api/auth/me", "/api/auth/demo", "/api/health"];
const cookieDefaults = { httpOnly: true, sameSite: "lax" as const, secure: process.env.COOKIE_SECURE === "true", path: "/" };

function sameOrigin(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new globalThis.URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi && !["GET", "HEAD", "OPTIONS"].includes(req.method) && !sameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  if (!(URL && ANON && SERVICE)) return NextResponse.next(); // local demo mode

  let res = NextResponse.next({ request: req });
  const sb = createServerClient(URL, ANON, {
    cookieOptions: cookieDefaults,
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, { ...options, ...cookieDefaults }));
      },
    },
  });
  const { data } = await sb.auth.getUser();
  const isPublic = PUBLIC.includes(pathname);

  if (!data.user && !isPublic) {
    if (isApi) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
    const to = req.nextUrl.clone();
    to.pathname = "/login";
    to.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(to);
  }
  if (data.user && (pathname === "/login" || pathname === "/signup")) {
    const to = req.nextUrl.clone();
    to.pathname = "/";
    to.search = "";
    return NextResponse.redirect(to);
  }
  return res;
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|svg|ico|jpg|webp)$).*)"],
};
