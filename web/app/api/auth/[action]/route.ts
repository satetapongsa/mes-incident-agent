// Sign up, sign in, sign out, who am I. Passwords go straight to Supabase Auth (bcrypt); nothing is stored here.
import { NextRequest, NextResponse } from "next/server";
import { authEnabled, userClient } from "@/lib/supabase";
import { clientIp, getMe, logActivity, rateLimit, tooMany } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,63}$/;
const WINDOW = 15 * 60 * 1000;

async function readJson(req: NextRequest): Promise<Record<string, unknown>> {
  try {
    const j = await req.json();
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}

function bad(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== "me") return bad("Not found", 404);
  const me = await getMe();
  if (!me) return NextResponse.json({ signed_in: false, auth_enabled: authEnabled() });
  return NextResponse.json({ signed_in: true, auth_enabled: authEnabled(), user: me });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (!["signup", "login", "logout"].includes(action)) return bad("Not found", 404);
  if (!authEnabled()) return bad("Sign-in is not configured (local demo mode)", 400);
  const sb = await userClient();

  if (action === "logout") {
    const me = await getMe();
    await sb.auth.signOut();
    await logActivity(me, "auth.logout", "profile", me?.id ?? null);
    return NextResponse.json({ ok: true });
  }

  if (!rateLimit(`${action}:${clientIp(req)}`, 10, WINDOW)) return tooMany();
  const body = await readJson(req);
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!EMAIL.test(email) || email.length > 254) return bad("Enter a valid email address");
  if (password.length < 8 || password.length > 72) return bad("Password must be 8-72 characters");

  if (action === "signup") {
    const fullName = String(body.full_name ?? "").trim().slice(0, 80);
    if (fullName.length < 2) return bad("Enter your name (at least 2 characters)");
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name: fullName } } });
    if (error || !data.user) return bad("Could not create the account. The email may already be registered.");
    if (!data.session) return bad("Account created, but email confirmation is on in Supabase. Turn it off, then sign in.");
    const me = await getMe();
    await logActivity(me, "auth.signup", "profile", data.user.id, { email });
    return NextResponse.json({ ok: true, user: me });
  }

  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.user) return bad("Wrong email or password", 401);
  const me = await getMe();
  if (!me) {
    await sb.auth.signOut();
    return bad("This account is disabled", 403);
  }
  await logActivity(me, "auth.login", "profile", data.user.id);
  return NextResponse.json({ ok: true, user: me });
}
