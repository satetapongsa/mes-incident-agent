// GET /api/activity?limit=200&actor=<uuid>&entity=<type> : the activity history (newest first)
import { NextRequest, NextResponse } from "next/server";
import { userClient } from "@/lib/supabase";
import { deny, getMe } from "@/lib/session";
import { UUID, needSupabase } from "@/lib/team";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const off = needSupabase();
  if (off) return off;
  if (!(await getMe())) return deny(401);
  const p = req.nextUrl.searchParams;
  const limit = Math.min(Math.max(Number(p.get("limit")) || 200, 1), 500);
  const sb = await userClient();
  let q = sb.from("activity_log").select("id, actor_id, actor_label, action, entity_type, entity_id, detail, created_at")
    .order("id", { ascending: false }).limit(limit);
  const actorId = p.get("actor");
  if (actorId && UUID.test(actorId)) q = q.eq("actor_id", actorId);
  const entity = p.get("entity");
  if (entity && /^[a-z_]{2,30}$/.test(entity)) q = q.eq("entity_type", entity);
  const { data, error } = await q;
  if (error) {
    console.error("activity:", error.message);
    return NextResponse.json({ error: "Could not load the history" }, { status: 500 });
  }
  return NextResponse.json(data);
}
