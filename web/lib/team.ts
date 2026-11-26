// Shared checks for the team routes (tasks, departments, users). Server only.
import "server-only";
import { NextResponse } from "next/server";
import { authEnabled, serviceClient } from "@/lib/supabase";
import { can, type Me } from "@/lib/session";

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function needSupabase() {
  return authEnabled()
    ? null
    : NextResponse.json({ error: "Teams, tasks and history need Supabase (set the SUPABASE_* variables)" }, { status: 503 });
}

export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const raw = await req.text();
  if (raw.length > 16 * 1024) throw new Error("too large");
  try {
    const j = raw ? JSON.parse(raw) : {};
    return j && typeof j === "object" && !Array.isArray(j) ? j : {};
  } catch {
    return {};
  }
}

export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** "member" | "lead" | null for this user in this department. */
export async function deptRole(me: Me, departmentId: string | null): Promise<string | null> {
  if (!me.id || !departmentId) return null;
  const { data } = await serviceClient().from("department_members").select("dept_role")
    .eq("department_id", departmentId).eq("user_id", me.id).maybeSingle();
  return data?.dept_role ?? null;
}

/** Supervisors and admins manage any department; a lead manages their own. */
export async function canManageDept(me: Me, departmentId: string) {
  return can(me, "supervisor") || (await deptRole(me, departmentId)) === "lead";
}
