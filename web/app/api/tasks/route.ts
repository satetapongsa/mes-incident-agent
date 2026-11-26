// GET /api/tasks?scope=all|mine|dept&status=... : the task board (agent-created work)
import { NextRequest, NextResponse } from "next/server";
import { userClient } from "@/lib/supabase";
import { getMe, deny } from "@/lib/session";
import { needSupabase } from "@/lib/team";

export const dynamic = "force-dynamic";
const STATUSES = ["waiting_approval", "todo", "in_progress", "done", "cancelled"];

export async function GET(req: NextRequest) {
  const off = needSupabase();
  if (off) return off;
  const me = await getMe();
  if (!me) return deny(401);
  const scope = req.nextUrl.searchParams.get("scope") ?? "all";
  const status = req.nextUrl.searchParams.get("status");

  const sb = await userClient(); // read with the user's session: Row Level Security applies
  let q = sb.from("tasks")
    .select("*, department:departments(id, code, name), assignee:profiles(id, full_name, email)")
    .order("priority", { ascending: true }).order("created_at", { ascending: false }).limit(300);
  if (status && STATUSES.includes(status)) q = q.eq("status", status);
  if (scope === "mine") q = q.eq("assignee_id", me.id!);
  if (scope === "dept") {
    const { data: mem } = await sb.from("department_members").select("department_id").eq("user_id", me.id!);
    const ids = (mem ?? []).map((m) => m.department_id);
    if (!ids.length) return NextResponse.json([]);
    q = q.in("department_id", ids);
  }
  const { data, error } = await q;
  if (error) {
    console.error("tasks:", error.message);
    return NextResponse.json({ error: "Could not load tasks" }, { status: 500 });
  }
  return NextResponse.json(data);
}
