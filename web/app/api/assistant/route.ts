// GET    /api/assistant : my chat history
// POST   /api/assistant {message} : ask the operations assistant (read-only agent tools)
// DELETE /api/assistant : clear my chat history
import { NextRequest, NextResponse } from "next/server";
import { AGENT, backendJson } from "@/lib/backend";
import { authEnabled, serviceClient, userClient } from "@/lib/supabase";
import { deny, getMe, logActivity, rateLimit } from "@/lib/session";
import { bad, readBody } from "@/lib/team";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const me = await getMe();
  if (!me) return deny(401);
  if (!authEnabled()) return NextResponse.json([]); // local demo mode: history only in the page
  const sb = await userClient();
  const { data } = await sb.from("chat_messages").select("id, role, content, created_at")
    .eq("user_id", me.id!).order("id", { ascending: false }).limit(40);
  return NextResponse.json((data ?? []).reverse());
}

export async function POST(req: NextRequest) {
  const me = await getMe();
  if (!me) return deny(401);
  if (!rateLimit(`chat:${me.email}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many questions, wait a minute" }, { status: 429 });
  }
  let b: Record<string, unknown>;
  try {
    b = await readBody(req);
  } catch {
    return bad("Message too long", 413);
  }
  const message = String(b.message ?? "").trim();
  if (!message || message.length > 2000) return bad("Write a question (max 2000 characters)");

  let history: { role: string; content: string }[] = [];
  if (authEnabled()) {
    const { data } = await serviceClient().from("chat_messages").select("role, content")
      .eq("user_id", me.id!).order("id", { ascending: false }).limit(6);
    history = (data ?? []).reverse();
  } else if (Array.isArray(b.history)) {
    history = (b.history as { role?: unknown; content?: unknown }[]).slice(-6)
      .filter((h) => (h.role === "user" || h.role === "assistant") && typeof h.content === "string")
      .map((h) => ({ role: h.role as string, content: (h.content as string).slice(0, 1500) }));
  }

  const r = await backendJson(`${AGENT}/chat`, { method: "POST", body: JSON.stringify({ message, history }) });
  if (!r.ok) return bad("The assistant is not available right now", 502);
  const out = r.data as { answer: string; mode: string; tools_used: string[]; note?: string };
  const answer = String(out.answer ?? "").slice(0, 8000);

  if (authEnabled()) {
    await serviceClient().from("chat_messages").insert([
      { user_id: me.id, role: "user", content: message },
      { user_id: me.id, role: "assistant", content: answer },
    ]);
  }
  await logActivity(me, "assistant.ask", "assistant", null, { tools: out.tools_used, mode: out.mode });
  return NextResponse.json({ answer, mode: out.mode, tools_used: out.tools_used, note: out.note });
}

export async function DELETE() {
  const me = await getMe();
  if (!me) return deny(401);
  if (authEnabled()) await serviceClient().from("chat_messages").delete().eq("user_id", me.id!);
  return NextResponse.json({ ok: true });
}
