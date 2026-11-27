// GET /api/notifications : what needs the signed-in user, newest first.
// Built on the fly from live data (no extra table): AI proposals waiting for approval, new urgent tickets,
// machine alarms, my / my departments' open tasks and what other people did recently.
// Read / unread is kept in the browser (ids already seen).
import { NextResponse } from "next/server";
import { REMEDY, backendJson } from "@/lib/backend";
import { can, deny, getMe } from "@/lib/session";
import { authEnabled, serviceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Level = "alarm" | "warn" | "info" | "ok";
interface Note { id: string; kind: string; level: Level; title: string; text: string; vars?: Record<string, string | number>; href: string; at: string }

const DID: Record<string, string> = {
  "action.approve": "Fix approved", "action.reject": "Fix rejected", "task.start": "Task started", "task.done": "Task finished",
  "incident.create": "Ticket opened", "incident.resolve": "Ticket resolved", "demo.reset": "Demo data reset",
};
const DAY = 24 * 3600 * 1000;
const recent = (iso: string | null | undefined, ms = DAY) => !!iso && Date.now() - new Date(iso).getTime() < ms;
const arr = <T,>(d: unknown): T[] => (Array.isArray(d) ? (d as T[]) : []);

interface Action { id: number; incident_id: string; action_type: string; status: string; risk: string; created_at: string; incident_summary: string }
interface Incident { incident_id: string; summary: string; status: string; priority: number; created_at: string; ci_name: string | null }
interface Eq { equipment_id: string; state: string; interface_status: string; heartbeat_age_sec: number; updated_at?: string }

export async function GET() {
  const me = await getMe();
  if (!me) return deny(401);
  const now = new Date().toISOString();
  const out: Note[] = [];

  const [acts, incs, eqs] = await Promise.all([
    backendJson(`${REMEDY}/api/actions`).catch(() => null),
    backendJson(`${REMEDY}/api/incidents`).catch(() => null),
    backendJson(`${REMEDY}/api/mes/equipment`).catch(() => null),
  ]);

  if (can(me, "engineer")) {
    for (const a of arr<Action>(acts?.data).filter((x) => x.status === "Pending")) {
      out.push({ id: `act-${a.id}`, kind: "approval", level: a.risk === "high" ? "alarm" : "warn", title: "AI proposal waiting for approval",
                 text: "{type} for {id}", vars: { type: a.action_type, id: a.incident_id }, href: `/approvals`, at: a.created_at });
    }
  }
  for (const i of arr<Incident>(incs?.data).filter((x) => !["Resolved", "Closed", "Cancelled"].includes(x.status) && recent(x.created_at))) {
    out.push({ id: `inc-${i.incident_id}`, kind: "ticket", level: i.priority <= 2 ? "alarm" : "info",
               title: i.priority <= 2 ? "New urgent ticket" : "New ticket", text: "{id}: {s}", vars: { id: i.incident_id, s: i.summary.slice(0, 90) },
               href: `/incidents/${i.incident_id}`, at: i.created_at });
  }
  for (const e of arr<Eq>(eqs?.data)) {
    const why = e.state === "Down" ? "down" : e.interface_status !== "Online" ? `interface ${e.interface_status}` : e.heartbeat_age_sec > 600 ? "no heartbeat" : null;
    if (!why) continue;
    out.push({ id: `eq-${e.equipment_id}-${why}`, kind: "machine", level: "alarm", title: "Machine alarm", text: "{id}: {why}",
               vars: { id: e.equipment_id, why }, href: `/mes/${e.equipment_id}`, at: e.updated_at ?? now });
  }

  if (authEnabled() && me.id) {
    const sb = serviceClient();
    const { data: mem } = await sb.from("department_members").select("department_id").eq("user_id", me.id);
    const depts = (mem ?? []).map((m) => m.department_id as string);
    const [{ data: tasks }, { data: acts2 }] = await Promise.all([
      sb.from("tasks").select("id, incident_id, title, status, priority, department_id, assignee_id, created_at, updated_at")
        .in("status", ["todo", "in_progress"]).order("created_at", { ascending: false }).limit(50),
      sb.from("activity_log").select("id, actor_id, actor_label, action, entity_type, entity_id, created_at")
        .in("action", ["action.approve", "action.reject", "task.start", "task.done", "incident.create", "incident.resolve", "demo.reset"])
        .gte("created_at", new Date(Date.now() - DAY).toISOString()).order("id", { ascending: false }).limit(15),
    ]);
    for (const tk of tasks ?? []) {
      const mine = tk.assignee_id === me.id;
      const dept = tk.department_id && depts.includes(tk.department_id);
      if (!mine && !dept && !(tk.status === "todo" && can(me, "supervisor"))) continue;
      out.push({ id: `task-${tk.id}-${tk.status}`, kind: "task", level: tk.priority <= 2 ? "warn" : "info",
                 title: mine ? "Task assigned to you" : tk.status === "todo" ? "Task waiting for your team" : "Task in progress",
                 text: "{id}: {s}", vars: { id: tk.incident_id, s: String(tk.title).slice(0, 90) }, href: "/tasks", at: tk.updated_at ?? tk.created_at });
    }
    for (const a of acts2 ?? []) {
      if (a.actor_id === me.id) continue;
      out.push({ id: `log-${a.id}`, kind: "activity", level: a.action === "action.approve" || a.action === "task.done" || a.action === "incident.resolve" ? "ok" : "info",
                 title: DID[a.action] ?? "Team activity", text: "{who} · {id}", vars: { who: a.actor_label, id: a.entity_id ?? "" },
                 href: a.entity_type === "incident" && a.entity_id ? `/incidents/${a.entity_id}` : "/activity", at: a.created_at });
    }
  }

  out.sort((a, b) => (a.at < b.at ? 1 : -1));
  return NextResponse.json(out.slice(0, 40));
}
