"use client";
import Link from "next/link";
import { useState } from "react";
import {
  BarChart3, BookOpen, Bot, BrainCircuit, ClipboardCheck, Database, Factory, History, Home, KanbanSquare,
  MessageSquareText, ScrollText, Settings, TicketCheck, Users, Wrench, type LucideIcon,
} from "lucide-react";
import { canDo, post, useApi, useMe } from "@/lib/api";
import { useT } from "@/lib/i18n";

type Item = [string, string, LucideIcon];
// Grouped by what the person is doing; the counts show where work is waiting.
const GROUPS: [string, Item[]][] = [
  ["My work", [
    ["/", "Home", Home],
    ["/approvals", "Approvals", ClipboardCheck],
    ["/tasks", "Tasks", KanbanSquare],
    ["/assistant", "Assistant", MessageSquareText],
  ]],
  ["Shop floor", [
    ["/incidents", "Incidents", TicketCheck],
    ["/mes", "Equipment & lots", Factory],
  ]],
  ["Review", [
    ["/analysis", "Analysis", BarChart3],
    ["/activity", "Activity", History],
    ["/audit", "MES audit log", ScrollText],
  ]],
  ["Setup", [
    ["/team", "Team", Users],
    ["/skills", "Agent skills", BookOpen],
    ["/settings", "Settings", Settings],
  ]],
];

export const AUTH_PAGES = ["/login", "/signup"];

interface Status { database: boolean; mcp_server: boolean; llm_mode: string; provider: string; model: string | null;
  auto: { enabled: boolean; current_incident: string | null; handled_count: number } }

function Light({ ok, icon: Icon, label }: { ok: boolean | null; icon: LucideIcon; label: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-steel-100">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${ok === null ? "bg-steel-600" : ok ? "bg-steel-300" : "bg-alarm"}`} />
      <Icon className="h-4 w-4 shrink-0 text-steel-300" />
      <span className="truncate">{label}</span>
    </div>
  );
}

function SystemBox() {
  const t = useT();
  const { me } = useMe();
  const { data: st, error, reload } = useApi<Status>("status", 10000);
  const [busy, setBusy] = useState(false);
  const up = st && !error;
  const auto = st?.auto;
  const mayToggle = canDo(me, "supervisor");

  async function toggle() {
    if (!auto || !mayToggle) return;
    setBusy(true);
    try {
      await post("auto", { enabled: !auto.enabled });
      await reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5 border-t border-steel-600 p-3">
      <Light ok={up ? st!.database : error ? false : null} icon={Database} label="Oracle + Remedy" />
      <Light ok={up ? st!.mcp_server : error ? false : null} icon={Wrench} label={t("MCP tools")} />
      <Light ok={up ? true : error ? false : null} icon={BrainCircuit}
             label={!st ? "AI" : st.llm_mode === "llm" ? `AI: ${st.provider}` : t("AI: offline mode")} />
      {auto && (
        <button onClick={toggle} disabled={busy || !mayToggle}
                className="flex w-full items-center gap-2 rounded-sm border border-steel-600 px-2.5 py-2 text-left text-sm text-steel-100 hover:bg-steel-700 disabled:cursor-not-allowed disabled:opacity-60"
                title={mayToggle ? t("When on, the AI analyses every new ticket by itself. Fixes still need approval.") : t("Supervisor or admin only")}>
          <Bot className="h-4 w-4" />
          <span className="flex-1">{t("AI auto mode")}</span>
          <span className={`relative h-5 w-9 rounded-full ${auto.enabled ? "bg-nav-active" : "bg-steel-600"}`}>
            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${auto.enabled ? "left-[18px]" : "left-0.5"}`} />
          </span>
        </button>
      )}
    </div>
  );
}

export default function Sidebar({ path, open, onClose }: { path: string; open: boolean; onClose: () => void }) {
  const t = useT();
  const { data: kpi } = useApi<{ pending_approvals: number }>("analytics/kpis", 15000);
  const badge: Record<string, number | undefined> = { "/approvals": kpi?.pending_approvals };

  return (
    <>
      {open && <div className="fixed inset-0 top-14 z-30 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside className={`fixed bottom-0 left-0 top-14 z-30 flex w-60 flex-col bg-steel transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <nav className="flex-1 space-y-4 overflow-y-auto p-3">
          {GROUPS.map(([group, items]) => (
            <div key={group}>
              <div className="mb-1 px-3 text-xs font-semibold text-steel-300">{t(group)}</div>
              {items.map(([href, label, Icon]) => {
                const active = href === "/" ? path === "/" : path.startsWith(href);
                return (
                  <Link key={href} href={href} onClick={onClose} aria-current={active ? "page" : undefined}
                        className={`flex h-11 items-center gap-3 rounded-sm border-l-4 px-3 text-[15px] transition-colors ${
                          active ? "border-nav-active bg-steel-700 font-semibold text-white" : "border-transparent text-steel-100 hover:bg-steel-700"}`}>
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.25 : 1.75} />
                    <span className="flex-1 truncate">{t(label)}</span>
                    {!!badge[href] && <span className="rounded-sm bg-warn px-1.5 text-xs font-bold text-black">{badge[href]}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <SystemBox />
      </aside>
    </>
  );
}
