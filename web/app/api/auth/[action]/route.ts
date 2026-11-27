// Sign up, sign in, quick demo sign-in, sign out, who am I.
// Passwords go straight to Supabase Auth (bcrypt); nothing is stored here.
import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { authEnabled, serviceClient, userClient } from "@/lib/supabase";
import { clientIp, getMe, logActivity, rateLimit, tooMany } from "@/lib/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,63}$/;
const WINDOW = 15 * 60 * 1000;

// Quick demo sign-in (local demo only, DEMO_LOGIN=true): one ready account per role, never admin.
const DEMO_ROLES = { operator: "Demo Operator", engineer: "Demo Engineer", supervisor: "Demo Supervisor" } as const;
type DemoRole = keyof typeof DEMO_ROLES;
const demoEnabled = () => process.env.DEMO_LOGIN === "true" && authEnabled();
const demoEmail = (r: DemoRole) => `demo-${r}@example.com`;
/** Password derived from the server secret: nobody types or stores it. */
const demoPassword = (r: DemoRole) =>
  createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(`mia-demo:${r}`).digest("base64url").slice(0, 32);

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
  const demo = demoEnabled();
  if (!me) return NextResponse.json({ signed_in: false, auth_enabled: authEnabled(), demo_login: demo });
  return NextResponse.json({ signed_in: true, auth_enabled: authEnabled(), demo_login: demo, user: me });
}

/** Create the account if needed (confirmed, no email sent) and make sure it has the right role and password. */
async function ensureUser(email: string, password: string, fullName: string, role?: DemoRole) {
  const admin = serviceClient();
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName } });
  let id = data?.user?.id;
  if (error) {
    if (!role) return { error: "Could not create the account. The email may already be registered." };
    const { data: p } = await admin.from("profiles").select("id").eq("email", email).single();
    if (!p) return { error: "Could not prepare the demo account" };
    id = p.id;
    await admin.auth.admin.updateUserById(p.id, { password });
  }
  if (role && id) await admin.from("profiles").update({ app_role: role, full_name: fullName, is_active: true }).eq("id", id);
  return { id };
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (!["signup", "login", "logout", "demo"].includes(action)) return bad("Not found", 404);
  if (!authEnabled()) return bad("Sign-in is not configured (local demo mode)", 400);
  const sb = await userClient();

  if (action === "logout") {
    const me = await getMe();
    await sb.auth.signOut();
    await logActivity(me, "auth.logout", "profile", me?.id ?? null);
    return NextResponse.json({ ok: true });
  }

  const body = await readJson(req);

  if (action === "demo") {
    if (!demoEnabled()) return bad("Not found", 404);
    if (!rateLimit(`demo:${clientIp(req)}`, 30, WINDOW)) return tooMany();
    const role = String(body.role ?? "") as DemoRole;
    if (!(role in DEMO_ROLES)) return bad("Unknown demo role");
    const email = demoEmail(role), password = demoPassword(role);
    let r = await sb.auth.signInWithPassword({ email, password });
    if (r.error) {
      const made = await ensureUser(email, password, DEMO_ROLES[role], role);
      if (made.error) return bad(made.error, 500);
      r = await sb.auth.signInWithPassword({ email, password });
      if (r.error) return bad("Could not sign in to the demo account", 500);
    } else {
      // keep the role right even if someone changed it on the Team page
      await serviceClient().from("profiles").update({ app_role: role, is_active: true }).eq("id", r.data.user.id);
    }
    const me = await getMe();
    await logActivity(me, "auth.demo_login", "profile", r.data.user?.id ?? null, { role });
    return NextResponse.json({ ok: true, user: me });
  }

  if (!rateLimit(`${action}:${clientIp(req)}`, 10, WINDOW)) return tooMany();
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!EMAIL.test(email) || email.length > 254) return bad("Enter a valid email address");
  if (password.length < 8 || password.length > 72) return bad("Password must be 8-72 characters");

  if (action === "signup") {
    const fullName = String(body.full_name ?? "").trim().slice(0, 80);
    if (fullName.length < 2) return bad("Enter your name (at least 2 characters)");
    // created already confirmed: no confirmation email, signed in right away
    const made = await ensureUser(email, password, fullName);
    if (made.error) return bad(made.error);
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return bad("Account created. Please sign in.");
    const me = await getMe();
    await logActivity(me, "auth.signup", "profile", made.id ?? null, { email });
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
