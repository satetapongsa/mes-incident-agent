// GET  /api/departments : departments with their members and open task counts
// POST /api/departments : create a department (admin)
import { NextRequest, NextResponse } from "next/server";
import { serviceClient, userClient } from "@/lib/supabase";
import { deny, getMe, logActivity, requireRole } from "@/lib/session";
import { bad, needSupabase, readBody } from "@/lib/team";

export const dynamic = "force-dynamic";

export async function GET() {
  const off = needSupabase();
  if (off) return off;
  if (!(await getMe())) return deny(401);
  const sb = await userClient();
  const [{ data: depts, error }, { data: open }] = await Promise.all([
    sb.from("departments")
      .select("id, code, name, remedy_group, description, members:department_members(dept_role, added_at, user:profiles!department_members_user_id_fkey(id, full_name, email, app_role))")
      .order("name"),
    sb.from("tasks").select("department_id, status").in("status", ["waiting_approval", "todo", "in_progress"]),
  ]);
  if (error) {
    console.error("departments:", error.message);
    return NextResponse.json({ error: "Could not load departments" }, { status: 500 });
  }
  const count = new Map<string, number>();
  for (const t of open ?? []) if (t.department_id) count.set(t.department_id, (count.get(t.department_id) ?? 0) + 1);
  return NextResponse.json((depts ?? []).map((d) => ({ ...d, open_tasks: count.get(d.id) ?? 0 })));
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
  const code = String(b.code ?? "").trim().toUpperCase();
  const name = String(b.name ?? "").trim();
  const description = String(b.description ?? "").trim().slice(0, 500) || null;
  if (!/^[A-Z0-9_-]{2,20}$/.test(code)) return bad("Code: 2-20 letters, digits, _ or -");
  if (name.length < 2 || name.length > 80) return bad("Name: 2-80 characters");
  const { data, error } = await serviceClient().from("departments")
    .insert({ code, name, description, created_by: me.id }).select("id").single();
  if (error) return bad(error.code === "23505" ? "This code already exists" : "Could not create the department");
  await logActivity(me, "department.create", "department", data.id, { code, name });
  return NextResponse.json(data, { status: 201 });
}
