"use client";
import Link from "next/link";
import { ArrowRight, BarChart3, Bot, ClipboardCheck, Cpu, Home as HomeIcon, Inbox, KanbanSquare, Repeat, Timer, TrendingUp } from "lucide-react";
import { useApi } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Badge, Card, Empty, ErrorBox, Kpi, Loading, PageTitle } from "@/components/ui";
import HowItWorks from "@/components/HowItWorks";
import { ParetoChart, TrendChart, type ParetoRow, type TrendRow } from "@/components/charts";

interface Kpis {
  open_incidents: number; new_incidents: number; open_high_priority: number; mttr_hours_30d: number;
  pct_resolved_by_agent: number; pending_approvals: number; created_today: number; resolved_today: number;
  total_incidents: number; equipment_alerts: number; lots_on_hold: number;
}
interface Recurring { ci_name: string; category_tier3: string; occurrences: number; open_count: number; top_root_cause: string; avg_mttr_hours: number }
interface Task { status: string }

/** One job waiting for people: big target, the count, and what pressing it does. */
function Job({ href, icon: Icon, count, title, text, level }: {
  href: string; icon: typeof Inbox; count: number | string; title: string; text: string; level: "alarm" | "warn" | "normal";
}) {
  const bar = level === "alarm" ? "border-l-alarm" : level === "warn" ? "border-l-warn" : "border-l-zinc-700";
  const num = level === "alarm" ? "text-alarm-text" : level === "warn" ? "text-warn-text" : "text-zinc-400";
  return (
    <Link href={href} className={`card group flex items-center gap-4 border-l-[6px] p-4 transition-colors hover:bg-rowhover ${bar}`}>
      <Icon className="h-7 w-7 shrink-0 text-zinc-400" strokeWidth={1.75} />
      <div className="min-w-0 flex-1">
        <div className="text-base font-semibold text-zinc-100">{title}</div>
        <div className="text-sm text-zinc-500">{text}</div>
      </div>
      <div className={`text-4xl font-semibold tabular-nums ${num}`}>{count}</div>
      <ArrowRight className="h-5 w-5 shrink-0 text-zinc-600 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

export default function Home() {
  const t = useT();
  const k = useApi<Kpis>("analytics/kpis", 10000);
  const tasks = useApi<Task[]>("tasks?scope=dept", 15000);
  const pareto = useApi<ParetoRow[]>("analytics/pareto", 30000);
  const trend = useApi<TrendRow[]>("analytics/trend", 30000);
  const rec = useApi<Recurring[]>("analytics/recurring", 30000);
  const myOpen = tasks.data ? tasks.data.filter((x) => x.status === "todo" || x.status === "in_progress").length : null;

  return (
    <>
      <PageTitle title="What needs you now" icon={HomeIcon} sub="Start from the top. Everything else the AI agent does by itself." />
      <HowItWorks />
      {k.error && <div className="mb-4"><ErrorBox error={k.error} onRetry={k.reload} /></div>}
      {k.loading && !k.data ? <Loading /> : k.data && (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            <Job href="/approvals" icon={ClipboardCheck} count={k.data.pending_approvals}
                 level={k.data.pending_approvals ? "warn" : "normal"}
                 title={t("Approve the AI's fixes")}
                 text={k.data.pending_approvals ? t("Read the evidence, press Approve or Reject") : t("Nothing waiting")} />
            {myOpen !== null ? (
              <Job href="/tasks?scope=dept" icon={KanbanSquare} count={myOpen} level={myOpen ? "warn" : "normal"}
                   title={t("Tasks of my departments")} text={myOpen ? t("Press Start, then Done when it is fixed") : t("Nothing to do")} />
            ) : (
              <Job href="/incidents?status=New" icon={Inbox} count={k.data.new_incidents} level={k.data.new_incidents ? "warn" : "normal"}
                   title={t("New tickets")} text={t("Run the AI agent on them, or switch on auto mode")} />
            )}
            <Job href="/mes" icon={Cpu} count={k.data.equipment_alerts} level={k.data.equipment_alerts ? "alarm" : "normal"}
                 title={t("Equipment alarms")} text={k.data.equipment_alerts ? t("Interface down, stale heartbeat or machine down") : t("All equipment normal")} />
            <Job href="/incidents" icon={Inbox} count={k.data.open_high_priority} level={k.data.open_high_priority ? "alarm" : "normal"}
                 title={t("Urgent open tickets (P1-P2)")} text={t("{n} tickets open in total", { n: k.data.open_incidents })} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Kpi icon={Timer} label="Time to fix, last 30 days" value={k.data.mttr_hours_30d} unit="hours" hint={t("{n} resolved today", { n: k.data.resolved_today })} />
            <Kpi icon={Bot} label="Fixed with the AI" value={k.data.pct_resolved_by_agent ?? 0} unit="%" hint={t("AI proposal, human approved")} />
            <Kpi icon={Inbox} label="New today" value={k.data.created_today} hint={t("{n} tickets in the system", { n: k.data.total_incidents })} />
            <Kpi icon={Cpu} label="Lots on hold" value={k.data.lots_on_hold} color={k.data.lots_on_hold ? "text-warn-text" : "text-zinc-50"} hint={t("Equipment & lots")} />
          </div>
        </>
      )}

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Card title="Incidents by category (Pareto)" icon={BarChart3}>
          {pareto.error ? <ErrorBox error={pareto.error} /> : !pareto.data ? <Loading /> : pareto.data.length ? <ParetoChart data={pareto.data} /> : <Empty text="No data" />}
        </Card>
        <Card title="Last 30 days" icon={TrendingUp}>
          {trend.error ? <ErrorBox error={trend.error} /> : !trend.data ? <Loading /> : <TrendChart data={trend.data} />}
        </Card>
      </div>

      <Card title="Recurring equipment issues" icon={Repeat} className="mt-4" pad={false}
            right={<Link href="/analysis" className="flex items-center gap-1 text-sm font-semibold text-accent hover:underline">{t("Analysis")} <ArrowRight className="h-4 w-4" /></Link>}>
        {rec.error ? <div className="p-4"><ErrorBox error={rec.error} /></div> : !rec.data ? <div className="px-4"><Loading /></div> : rec.data.length === 0 ? <Empty text="No recurring issues" /> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>{t("Equipment")}</th><th>{t("Category")}</th><th>{t("Count (30 days)")}</th><th>{t("Open")}</th><th>{t("Avg time to fix")}</th><th>{t("Most common root cause")}</th></tr></thead>
              <tbody>
                {rec.data.map((r) => (
                  <tr key={r.ci_name + r.category_tier3}>
                    <td className="mono font-semibold"><Link href={`/mes/${r.ci_name}`} className="text-accent hover:underline">{r.ci_name}</Link></td>
                    <td>{r.category_tier3}</td>
                    <td className="font-semibold tabular-nums">{r.occurrences}</td>
                    <td>{r.open_count ? <Badge color="orange">{r.open_count}</Badge> : <span className="text-zinc-600">0</span>}</td>
                    <td className="tabular-nums">{r.avg_mttr_hours ?? "-"} h</td>
                    <td className="text-zinc-400">{r.top_root_cause}</td>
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
