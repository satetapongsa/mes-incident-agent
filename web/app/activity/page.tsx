"use client";
import Link from "next/link";
import { useState } from "react";
import { Bot, History, UserRound } from "lucide-react";
import { fmt, useApi } from "@/lib/api";
import { Badge, Card, Empty, ErrorBox, Loading, PageTitle } from "@/components/ui";
import { useT } from "@/lib/i18n";

interface Entry {
  id: number; actor_id: string | null; actor_label: string; action: string; entity_type: string;
  entity_id: string | null; detail: Record<string, unknown>; created_at: string;
}

const COLOR: Record<string, string> = {
  auth: "gray", incident: "blue", action: "yellow", task: "green", department: "purple", profile: "purple",
  agent: "blue", demo: "red", simulator: "red", assistant: "gray", analysis: "blue",
};

function target(e: Entry) {
  if (!e.entity_id) return <span className="text-zinc-600">-</span>;
  if (e.entity_type === "incident") return <Link className="mono text-accent hover:underline" href={`/incidents/${e.entity_id}`}>{e.entity_id}</Link>;
  if (e.entity_type === "task" && typeof e.detail.incident_id === "string") {
    return <Link className="mono text-accent hover:underline" href={`/incidents/${e.detail.incident_id}`}>{e.detail.incident_id}</Link>;
  }
  return <span className="mono text-zinc-400">{e.entity_type === "action" ? `action #${e.entity_id}` : e.entity_id.slice(0, 8)}</span>;
}

function details(d: Record<string, unknown>) {
  const skip = new Set(["path"]);
  return Object.entries(d).filter(([k]) => !skip.has(k))
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`).join(" · ");
}

export default function Activity() {
  const t = useT();
  const [entity, setEntity] = useState("");
  const log = useApi<Entry[]>(`activity?limit=300${entity ? `&entity=${entity}` : ""}`, 10000);

  return (
    <>
      <PageTitle title="Activity" icon={History} sub="Who did what, on which ticket, task or department. Cannot be edited or deleted."
                 right={
                   <select className="input h-8" value={entity} onChange={(e) => setEntity(e.target.value)}>
                     <option value="">{t("Everything")}</option>
                     {["incident", "action", "task", "department", "profile", "assistant"].map((x) => <option key={x} value={x}>{t(x)}</option>)}
                   </select>
                 } />
      <Card title="History" icon={History} pad={false}>
        {log.error ? <div className="p-4"><ErrorBox error={log.error} /></div> : !log.data ? <div className="px-4"><Loading /></div>
          : log.data.length === 0 ? <Empty text="Nothing recorded yet" /> : (
          <div className="max-h-[70vh] overflow-auto">
            <table className="tbl">
              <thead className="sticky top-0 z-10"><tr><th>{t("When")}</th><th>{t("Who")}</th><th>{t("Did")}</th><th>{t("On")}</th><th>{t("Details")}</th></tr></thead>
              <tbody>
                {log.data.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap text-zinc-500">{fmt(e.created_at)}</td>
                    <td className="whitespace-nowrap">
                      <span className="flex items-center gap-1.5">
                        {e.actor_id ? <UserRound className="h-3.5 w-3.5 text-zinc-500" /> : <Bot className="h-3.5 w-3.5 text-accent" />}
                        {e.actor_label}
                      </span>
                    </td>
                    <td><Badge color={COLOR[e.action.split(".")[0]] ?? "gray"}>{e.action}</Badge></td>
                    <td>{target(e)}</td>
                    <td className="max-w-md truncate text-xs text-zinc-500" title={details(e.detail)}>{details(e.detail)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
