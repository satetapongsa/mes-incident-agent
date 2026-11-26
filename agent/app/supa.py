"""Supabase (PostgREST) access for the agent: the task workflow and the activity history.

Uses the service role key from the environment (server side only). Every call is best effort: when Supabase is not
configured or not reachable the agent keeps working on Oracle exactly as before.
"""
from __future__ import annotations

import logging
from datetime import datetime, timezone

import httpx

from . import config

log = logging.getLogger("agent.supa")


def enabled() -> bool:
    return bool(config.SUPABASE_URL and config.SUPABASE_SERVICE_ROLE_KEY)


def _headers(prefer: str = "return=representation") -> dict:
    key = config.SUPABASE_SERVICE_ROLE_KEY
    h = {"apikey": key, "Content-Type": "application/json", "Prefer": prefer}
    if key.startswith("eyJ"):  # legacy JWT service_role key; new sb_secret_ keys go in apikey only
        h["Authorization"] = f"Bearer {key}"
    return h


async def _req(method: str, table: str, *, params: dict | None = None, json: object | None = None,
               prefer: str = "return=representation"):
    async with httpx.AsyncClient(timeout=10) as c:
        r = await c.request(method, f"{config.SUPABASE_URL}/rest/v1/{table}", params=params, json=json,
                            headers=_headers(prefer))
        if r.status_code >= 400:
            raise RuntimeError(f"supabase {method} {table} -> {r.status_code}: {r.text[:200]}")
        return r.json() if r.content else None


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


async def department_id(remedy_group: str | None) -> str | None:
    if not remedy_group:
        return None
    rows = await _req("GET", "departments", params={"remedy_group": f"eq.{remedy_group}", "select": "id"})
    return rows[0]["id"] if rows else None


async def activity(action: str, entity_type: str, entity_id: str | None, detail: dict) -> None:
    await _req("POST", "activity_log", prefer="return=minimal", json={
        "actor_id": None, "actor_label": "agent", "action": action, "entity_type": entity_type,
        "entity_id": entity_id, "detail": detail})


async def task_for_proposal(incident: dict, proposal: dict, root_cause: str | None, skill: str | None) -> None:
    """The agent proposed an action: put a task for the ticket's department in the approval queue."""
    if not enabled() or not proposal.get("action_id"):
        return
    try:
        atype = proposal.get("action_type")
        params = proposal.get("params") or {}
        group = incident.get("assigned_group")
        title = (f"Approve {atype} for {incident['incident_id']}" if atype != "escalate_to_group"
                 else f"Approve escalation of {incident['incident_id']} to {params.get('group_name')}")
        summary = "\n".join(x for x in [
            f"Ticket: {incident.get('summary')}",
            f"Root cause (agent): {root_cause}" if root_cause else None,
            f"Proposed: {atype} {params}",
            f"Reason: {proposal.get('reason')}" if proposal.get("reason") else None,
            f"Runbook: {skill}" if skill else None,
        ] if x)
        row = {
            "incident_id": incident["incident_id"], "action_id": int(proposal["action_id"]), "action_type": atype,
            "department_id": await department_id(group), "title": title[:200], "ai_summary": summary[:4000],
            "risk": proposal.get("risk"), "priority": int(incident.get("priority") or 3),
            "status": "waiting_approval", "created_by": "agent",
        }
        await _req("POST", "tasks", params={"on_conflict": "action_id"}, json=row,
                   prefer="resolution=merge-duplicates,return=minimal")
        await activity("task.create", "incident", incident["incident_id"],
                       {"action_id": row["action_id"], "action_type": atype, "department": group})
    except Exception as e:  # noqa: BLE001
        log.warning("task for proposal not saved: %s", e)


async def task_after_verify(action: dict, resolved: bool, escalated: bool, check_text: str) -> None:
    """After the approved action ran: fix verified -> done; escalation -> todo for the new department;
    verification failed -> todo so a person looks at it."""
    if not enabled():
        return
    try:
        p = action.get("params") or {}
        if resolved:
            patch = {"status": "done", "done_at": _now(), "done_note": f"Verified by agent: {check_text}"[:2000]}
        elif escalated:
            patch = {"status": "todo", "department_id": await department_id(p.get("group_name")),
                     "title": f"Fix {action['incident_id']} (escalated to {p.get('group_name')})"[:200]}
        else:
            patch = {"status": "todo", "title": f"Check {action['incident_id']}: verification failed"[:200],
                     "done_note": None}
        await _req("PATCH", "tasks", params={"action_id": f"eq.{int(action['id'])}"}, json=patch,
                   prefer="return=minimal")
        await activity("task.update", "incident", action["incident_id"],
                       {"action_id": action["id"], "status": patch["status"], "check": check_text[:500]})
    except Exception as e:  # noqa: BLE001
        log.warning("task after verify not saved: %s", e)
