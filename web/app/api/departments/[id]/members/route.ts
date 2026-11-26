// POST   /api/departments/{id}/members  {user_id, dept_role} : add or change a member (lead of it, supervisor, admin)
// DELETE /api/departments/{id}/members?user_id=...           : remove a member
import { NextRequest, NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase";
import { deny, getMe, logActivity } from "@/lib/session";
import { UUID, bad, canManageDept, needSupabase, readBody } from "@/lib/team";

export const dynamic = "force-dynamic";

async function gate(id: string) {
  const off = needSupabase();
  if (off) return off;
  const me = await getMe();
  if (!me) return deny(401);
  if (!UUID.test(id)) return bad("Not found", 404);
  if (!(await canManageDept(me, id))) return deny(403, "Only the department lead, a supervisor or an admin can change members");
  return me;
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await gate(id);
  if (me instanceof NextResponse) return me;
  let b: Record<string, unknown>;
  try {
    b = await readBody(req);
  } catch {
    return bad("Request too large", 413);
  }
  const userId = String(b.user_id ?? "");
  const deptRole = b.dept_role === "lead" ? "lead" : "member";
  if (!UUID.test(userId)) return bad("Choose a user");
  const db = serviceClient();
  const { data: user } = await db.from("profiles").select("id, email").eq("id", userId).maybeSingle();
  if (!user) return bad("User not found", 404);
  const { error } = await db.from("department_members")
    .upsert({ department_id: id, user_id: userId, dept_role: deptRole, added_by: me.id }, { onConflict: "department_id,user_id" });
  if (error) return bad("Could not save the member", 500);
  await logActivity(me, "department.member_set", "department", id, { user: user.email, dept_role: deptRole });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const me = await gate(id);
  if (me instanceof NextResponse) return me;
  const userId = req.nextUrl.searchParams.get("user_id") ?? "";
  if (!UUID.test(userId)) return bad("Choose a user");
  const db = serviceClient();
  const { data: user } = await db.from("profiles").select("email").eq("id", userId).maybeSingle();
  const { error } = await db.from("department_members").delete().eq("department_id", id).eq("user_id", userId);
  if (error) return bad("Could not remove the member", 500);
  await logActivity(me, "department.member_remove", "department", id, { user: user?.email ?? userId });
  return NextResponse.json({ ok: true });
}
