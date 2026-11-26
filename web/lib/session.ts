// Who is calling, what may they do, and the activity history. Server only.
import "server-only";
import { NextResponse } from "next/server";
import { authEnabled, serviceClient, userClient } from "@/lib/supabase";

export type Role = "operator" | "engineer" | "supervisor" | "admin";
export const ROLES: Role[] = ["operator", "engineer", "supervisor", "admin"];
const RANK: Record<Role, number> = { operator: 1, engineer: 2, supervisor: 3, admin: 4 };

export interface Me {
  id: string | null;
  email: string;
  full_name: string;
  app_role: Role;
  local: boolean; // local demo mode: Supabase not configured, no sign-in
}

const LOCAL: Me = { id: null, email: "local-demo", full_name: "Local demo", app_role: "admin", local: true };

/** The signed-in user with the role from the database (never from the request). */
export async function getMe(): Promise<Me | null> {
  if (!authEnabled()) return LOCAL;
  const sb = await userClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await serviceClient()
    .from("profiles").select("id, email, full_name, app_role, is_active").eq("id", data.user.id).single();
  if (!p || !p.is_active) return null;
  return { id: p.id, email: p.email, full_name: p.full_name, app_role: p.app_role as Role, local: false };
}

export const can = (me: Me, role: Role) => RANK[me.app_role] >= RANK[role];

/** Name written to Oracle (Remedy/MES audit): the account email, at most 60 characters. */
export const actor = (me: Me) => me.email.slice(0, 60);

export function deny(status: 401 | 403, error = status === 401 ? "Sign in required" : "You are not allowed to do this") {
  return NextResponse.json({ error }, { status });
}

/** Gate for route handlers: returns the user, or a 401/403 response. */
export async function requireRole(role: Role): Promise<Me | NextResponse> {
  const me = await getMe();
  if (!me) return deny(401);
  if (!can(me, role)) return deny(403);
  return me;
}

/** Append to the activity history (who did what, where). Best effort: never breaks the action itself. */
export async function logActivity(me: Me | null, action: string, entityType: string, entityId: string | null,
                                  detail: Record<string, unknown> = {}) {
  if (!authEnabled()) return;
  try {
    await serviceClient().from("activity_log").insert({
      actor_id: me?.id ?? null, actor_label: me?.email ?? "system", action, entity_type: entityType,
      entity_id: entityId, detail,
    });
  } catch (e) {
    console.error("activity log failed:", (e as Error).message);
  }
}

/** Client IP for rate limits (first X-Forwarded-For hop when behind a proxy). */
export function clientIp(req: Request) {
  return (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
}

const hits = new Map<string, number[]>();

/** Fixed-window limiter in memory (one web container). Returns true when the call is allowed. */
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}

export const tooMany = () => NextResponse.json({ error: "Too many attempts, wait a few minutes" }, { status: 429 });
