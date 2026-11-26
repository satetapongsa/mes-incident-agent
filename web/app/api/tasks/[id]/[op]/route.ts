// POST /api/tasks/{id}/start  : take an escalated task (todo -> in_progress, assignee = me, ticket In Progress)
// POST /api/tasks/{id}/done   : finish it (in_progress -> done); the note becomes the Remedy resolution
import { NextRequest, NextResponse } from "next/server";
import { backendJson, REMEDY } from "@/lib/backend";
import { actor, can, deny, getMe, logActivity } from "@/lib/session";
import { serviceClient } from "@/lib/supabase";
import { UUID, bad, deptRole, needSupabase, readBody } from "@/lib/team";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string; op: string }> }) {
  const off = needSupabase();
  if (off) return off;
  const me = await getMe();
  if (!me) return deny(401);
  const { id, op } = await ctx.params;
  if (!UUID.test(id) || !["start", "done"].includes(op)) return bad("Not found", 404);

  const db = serviceClient();
  const { data: task } = await db.from("tasks").select("*").eq("id", id).maybeSingle();
  if (!task) return bad("Task not found", 404);
  const role = await deptRole(me, task.department_id);
  const now = new Date().toISOString();

  if (op === "start") {
    if (task.status !== "todo") return bad(`Task is ${task.status}; only a to-do task can be started`, 409);
    if (!role && !can(me, "supervisor")) return deny(403, "Only members of this department can start it");
    const { error } = await db.from("tasks").update({ status: "in_progress", assignee_id: me.id, started_at: now })
      .eq("id", id).eq("status", "todo");
    if (error) return bad("Could not start the task", 500);
    await backendJson(`${REMEDY}/api/incidents/${task.incident_id}/status`, {
      method: "PATCH", token: true,
      body: JSON.stringify({ status: "In Progress", user: actor(me), note: `Task started by ${me.email}` }),
    });
    await logActivity(me, "task.start", "task", id, { incident_id: task.incident_id });
    return NextResponse.json({ ok: true });
  }

  // done
  if (task.status !== "in_progress") return bad(`Task is ${task.status}; press Start first`, 409);
  if (task.assignee_id !== me.id && role !== "lead" && !can(me, "supervisor")) {
    return deny(403, "Only the assignee, the department lead or a supervisor can finish it");
  }
  let body: Record<string, unknown>;
  try {
    body = await readBody(req);
  } catch {
    return bad("Request too large", 413);
  }
  const note = String(body.note ?? "").trim().slice(0, 2000);
  if (note.length < 5) return bad("Write what was done (at least 5 characters)");
  const fromAgent = /Root cause \(agent\): (.+)/.exec(task.ai_summary ?? "")?.[1];
  const rootCause = String(body.root_cause ?? "").trim().slice(0, 2000) || fromAgent || "See resolution note";

  const res = await backendJson(`${REMEDY}/api/incidents/${task.incident_id}/resolve`, {
    method: "POST", token: true,
    body: JSON.stringify({ root_cause: rootCause, resolution: note, resolved_by: "human", user: actor(me) }),
  });
  if (!res.ok) {
    const msg = (res.data as { error?: string } | null)?.error ?? "Remedy did not accept the resolution";
    return bad(`Ticket not resolved: ${msg}`, 409);
  }
  await db.from("tasks").update({ status: "done", done_at: now, done_note: note }).eq("id", id);
  await logActivity(me, "task.done", "task", id, { incident_id: task.incident_id });
  return NextResponse.json({ ok: true });
}
