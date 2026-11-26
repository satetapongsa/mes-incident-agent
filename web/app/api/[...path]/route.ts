// Backend-for-frontend: the browser only calls /api/*, this handler forwards to remedy-api / agent
// inside the docker network, using an allowlist (lib/backend.ts). The service token never reaches the browser.
// Every call is checked against the signed-in user's role; the user name sent on is taken from the session.
import { NextRequest, NextResponse } from "next/server";
import { AGENT, REMEDY, RULES, backendJson, base, headers, type Rule } from "@/lib/backend";
import { actor, can, deny, getMe, logActivity, type Me } from "@/lib/session";
import { authEnabled, serviceClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BODY = 64 * 1024;

function match(method: string, path: string) {
  return RULES.find((r) => r.method === method && r.re.test(path));
}

/** Replace every "who did it" field in the request with the signed-in account. */
function withActor(raw: string | undefined, me: Me, rule: Rule): string | undefined {
  if (raw === undefined) return undefined;
  let data: Record<string, unknown> = {};
  try {
    const j = raw ? JSON.parse(raw) : {};
    if (j && typeof j === "object" && !Array.isArray(j)) data = j;
  } catch {
    throw new Error("Body must be JSON");
  }
  const name = actor(me);
  for (const k of ["user", "submitter", "author"]) if (k in data) data[k] = name;
  if (!("user" in data)) data.user = name;
  if (rule.activity === "incident.create") data.submitter = name; // a new ticket is always submitted by the caller
  return JSON.stringify(data);
}

function entityOf(path: string, data: unknown): [string, string | null] {
  const inc = path.match(/INC\d{9}/i)?.[0] ?? (data as { incident_id?: string } | null)?.incident_id;
  const act = path.match(/^actions\/(\d+)/)?.[1];
  if (act) return ["action", act];
  if (inc) return ["incident", inc.toUpperCase()];
  return [path.split("/")[0], null];
}

async function audit(me: Me, rule: Rule, path: string, status: number, data: unknown) {
  if (!rule.activity || status >= 400) return;
  const [type, id] = entityOf(path, data);
  await logActivity(me, rule.activity, type, id, { path: `/api/${path}` });
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const path = parts.join("/");
  const rule = match(req.method, path);
  if (!rule) return NextResponse.json({ error: `Not allowed: ${req.method} /api/${path}` }, { status: 404 });

  const me = await getMe();
  if (!me) return deny(401);
  if (rule.role && !can(me, rule.role)) return deny(403, `Needs the ${rule.role} role or higher`);

  const qs = req.nextUrl.search;
  const url = `${base(rule.target)}${encodeURI(rule.to(path))}${qs}`;

  try {
    // Server-Sent Events: pass the stream through
    if (rule.stream) {
      const upstream = await fetch(url, { cache: "no-store", headers: { Accept: "text/event-stream" } });
      if (!upstream.ok || !upstream.body) {
        return NextResponse.json({ error: `stream failed (${upstream.status})` }, { status: 502 });
      }
      return new Response(upstream.body, {
        headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
      });
    }

    let body: string | undefined;
    if (req.method === "POST") {
      const raw = await req.text();
      if (raw.length > MAX_BODY) return NextResponse.json({ error: "Request too large" }, { status: 413 });
      // remedy writes carry the user name; agent calls do not need it
      body = rule.target === "remedy" ? withActor(raw, me, rule) : raw || undefined;
    }

    // Approve = approve (remedy) -> execute (remedy, PL/SQL action_pkg) -> verify + resolve (agent)
    if (rule.composite === "approve") {
      const id = path.split("/")[1];
      const user = actor(me);
      const approve = await backendJson(`${REMEDY}/api/actions/${id}/approve`, {
        method: "POST", token: true, body: JSON.stringify({ user }),
      });
      if (!approve.ok) return NextResponse.json(approve.data, { status: approve.status });
      const exec = await backendJson(`${REMEDY}/api/actions/${id}/execute`, {
        method: "POST", token: true, body: JSON.stringify({ user }),
      });
      if (!exec.ok) return NextResponse.json(exec.data, { status: exec.status });
      const verify = await backendJson(`${AGENT}/actions/${id}/verify`, { method: "POST" });
      await audit(me, rule, path, 200, null);
      return NextResponse.json({ execute: exec.data, verify: verify.data });
    }

    const r = await fetch(url, {
      method: req.method,
      headers: headers(rule, body ? { "Content-Type": "application/json" } : {}),
      body,
      cache: "no-store",
    });
    const text = await r.text();
    if (rule.activity && r.ok) {
      let data: unknown = null;
      try {
        data = JSON.parse(text);
      } catch {
        /* not JSON */
      }
      await audit(me, rule, path, r.status, data);
      // a rejected proposal closes its task
      if (rule.activity === "action.reject" && authEnabled()) {
        const id = Number(path.split("/")[1]);
        await serviceClient().from("tasks").update({ status: "cancelled", done_at: new Date().toISOString(),
          done_note: `Rejected by ${me.email}` }).eq("action_id", id);
      }
    }
    return new Response(text || "null", {
      status: r.status,
      headers: { "Content-Type": r.headers.get("content-type") ?? "application/json" },
    });
  } catch (e) {
    const msg = (e as Error).message;
    if (msg === "Body must be JSON") return NextResponse.json({ error: msg }, { status: 400 });
    console.error("BFF error:", msg);
    return NextResponse.json({ error: "Backend unreachable" }, { status: 502 });
  }
}

export const GET = handle;
export const POST = handle;
