// GET  /api/users                     : everyone with their departments (signed-in users)
// POST /api/users  {id, app_role?, is_active?} : change a user's role or disable an account (admin)
import { NextRequest, NextResponse } from "next/server";
import { serviceClient, userClient } from "@/lib/supabase";
import { ROLES, deny, getMe, logActivity, requireRole, type Role } from "@/lib/session";
import { UUID, bad, needSupabase, readBody } from "@/lib/team";

export const dynamic = "force-dynamic";

export async function GET() {
  const off = needSupabase();
  if (off) return off;
  if (!(await getMe())) return deny(401);
  const sb = await userClient();
  const { data, error } = await sb.from("profiles")
    .select("id, email, full_name, app_role, is_active, created_at, departments:department_members!department_members_user_id_fkey(dept_role, department:departments(code, name))")
    .order("created_at");
  if (error) {
    console.error("users:", error.message);
    return NextResponse.json({ error: "Could not load users" }, { status: 500 });
  }
  return NextResponse.json(data);
}

export async function POST(req: NextRequest) {
  const off = needSupabase();
  if (off) return off;
  const me = await requireRole("admin");
  if (me instanceof NextResponse) return me;
  let b: Record<string, unknown>;
  try {
    b = await readBody(req);
  } catch {
    return bad("Request too large", 413);
  }
  const id = String(b.id ?? "");
  if (!UUID.test(id)) return bad("Choose a user");
  const patch: { app_role?: Role; is_active?: boolean } = {};
  if (b.app_role !== undefined) {
    if (!ROLES.includes(b.app_role as Role)) return bad("Unknown role");
    patch.app_role = b.app_role as Role;
  }
  if (b.is_active !== undefined) patch.is_active = b.is_active === true;
  if (!Object.keys(patch).length) return bad("Nothing to change");
  if (id === me.id && (patch.app_role && patch.app_role !== "admin" || patch.is_active === false)) {
    return bad("You cannot remove your own admin role or disable yourself");
  }
  const db = serviceClient();
  const { data: before } = await db.from("profiles").select("email, app_role, is_active").eq("id", id).maybeSingle();
  if (!before) return bad("User not found", 404);
  const { error } = await db.from("profiles").update(patch).eq("id", id);
  if (error) return bad("Could not update the user", 500);
  await logActivity(me, "profile.update", "profile", id, { user: before.email, before, after: patch });
  return NextResponse.json({ ok: true });
}
