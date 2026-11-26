"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { use, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowLeft, Boxes, CheckCircle2, Cpu, Loader2, Play, Send, TicketCheck, TicketPlus, Wrench, X,
} from "lucide-react";
import { type Incident, ago, canDo, post, useApi, useMe } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { Badge, Card, Empty, ErrorBox, Loading, PriorityBadge, StateSignal, StatusSignal } from "@/components/ui";
import { machineModel, type Part } from "@/components/machine3d/parts";
import { findFaults, readings, reasonEn, type EquipmentData, type Fault, type OpenIncident } from "@/components/machine3d/faults";

// three.js needs the browser: load the viewer on the client only
const MachineViewer = dynamic(() => import("@/components/machine3d/MachineViewer"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center bg-[#06182f] text-sm text-[#8fd3ff]">Loading 3D model...</div>,
});

interface Equipment extends EquipmentData { area: string; operation: string; last_heartbeat: string }

function TicketComposer({ eq, part, fault, onClose }: { eq: Equipment; part: Part; fault?: Fault; onClose: () => void }) {
  const t = useT();
  // ticket text is written in English like every other Remedy ticket, whatever the screen language
  const reason = fault ? reasonEn(fault) : "";
  const [summary, setSummary] = useState(`${eq.equipment_id} ${part.name}: ${reason || "problem found"}`.slice(0, 200));
  const [details, setDetails] = useState([
    "Reported from the 3D machine view.",
    `Machine: ${eq.equipment_id} (${eq.eq_type}, ${eq.operation})`,
    `Part: ${part.name} - ${part.system}`,
    fault ? `Problem: ${reason}` : "Problem: ",
    `State ${eq.state}, interface ${eq.interface_status}, heartbeat ${eq.heartbeat_age_sec} s, recipe ${eq.current_recipe}`,
  ].join("\n"));
  const [priority, setPriority] = useState(fault?.level === "alarm" ? "2" : "3");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [made, setMade] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const inc = await post<Incident>("incidents", {
        summary, description: details, ci_name: eq.equipment_id, priority: Number(priority), source: "manual",
      });
      setMade(inc.incident_id);
    } catch (e2) {
      setErr((e2 as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function runAgent() {
    if (!made) return;
    setRunning(true);
    try {
      await post("runs", { incident_id: made });
      window.location.href = `/incidents/${made}`;
    } catch (e2) {
      setErr((e2 as Error).message);
      setRunning(false);
    }
  }

  if (made) {
    return (
      <div className="rounded border border-l-4 border-ok bg-ok/10 p-3 text-sm">
        <div className="flex items-center gap-2 font-semibold text-zinc-100"><CheckCircle2 className="h-4 w-4 text-ok" /> {t("Ticket {id} created", { id: made })}</div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={`/incidents/${made}`} className="btn h-9"><TicketCheck className="h-4 w-4" /> {t("Open ticket")}</Link>
          <button className="btn-primary h-9" onClick={runAgent} disabled={running}>
            {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {t("Run AI agent")}
          </button>
          <button className="btn-ghost h-9" onClick={onClose}>{t("Close")}</button>
        </div>
        {err && <div className="mt-2"><ErrorBox error={err} /></div>}
      </div>
    );
  }

  return (
    <form onSubmit={send} className="space-y-2 rounded border border-accent/60 bg-accent/5 p-3">
      <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
        <TicketPlus className="h-4 w-4 text-accent" /> {t("New ticket for this part")}
        <button type="button" className="btn-ghost ml-auto h-8 w-8 px-0" onClick={onClose} aria-label={t("Close")}><X className="h-4 w-4" /></button>
      </div>
      <input className="input w-full" required maxLength={200} value={summary} onChange={(e) => setSummary(e.target.value)} autoFocus />
      <textarea className="input w-full font-mono text-xs" rows={5} maxLength={4000} value={details} onChange={(e) => setDetails(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        <select className="input" value={priority} onChange={(e) => setPriority(e.target.value)} aria-label={t("Priority")}>
          <option value="1">{t("P1 Critical - line down")}</option>
          <option value="2">{t("P2 High - one machine down")}</option>
          <option value="3">{t("P3 Medium")}</option>
          <option value="4">{t("P4 Low")}</option>
        </select>
        <button className="btn-primary ml-auto" disabled={busy || !summary.trim()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {t("Send ticket")}
        </button>
      </div>
      {err && <ErrorBox error={err} />}
    </form>
  );
}

function PartBlock({ eq, part, fault, tickets, onTicket, onClose }: {
  eq: Equipment; part: Part; fault?: Fault; tickets: OpenIncident[]; onTicket: () => void; onClose: () => void;
}) {
  const t = useT();
  const rows = readings(part.role, eq);
  const related = tickets.filter((i) => fault?.tickets.includes(i.incident_id));
  return (
    <div className={`rounded border border-l-4 p-4 ${fault ? (fault.level === "alarm" ? "border-alarm bg-alarm/10" : "border-warn bg-warn/10") : "border-line bg-raised"}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-zinc-500">{t(part.system)}</div>
          <div className="text-lg font-semibold leading-snug text-zinc-50">{t(part.name)}</div>
        </div>
        <button className="btn-ghost h-8 w-8 px-0" onClick={onClose} aria-label={t("Close")}><X className="h-4 w-4" /></button>
      </div>
      <div className="mt-2">
        {fault ? (
          <Badge color={fault.level === "alarm" ? "red" : "amber"}><AlertTriangle className="h-3.5 w-3.5" /> {t(fault.level === "alarm" ? "Fault" : "Warning")}</Badge>
        ) : <Badge>{t("Normal")}</Badge>}
      </div>
      {fault && <p className="mt-2 text-sm font-semibold text-zinc-100">{t(fault.reason, fault.vars)}</p>}
      <p className="mt-2 text-sm text-zinc-400">{t(part.fn)}</p>
      {rows.length > 0 && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {rows.map((r) => (
            <div key={r.label} className="contents">
              <dt className="text-zinc-500">{t(r.label)}</dt>
              <dd className={`mono ${r.bad ? "font-semibold text-alarm-text" : "text-zinc-200"}`}>{t(r.value)}</dd>
            </div>
          ))}
        </dl>
      )}
      {related.length > 0 && (
        <div className="mt-3 space-y-1">
          <div className="text-xs font-semibold text-zinc-500">{t("Open tickets about this part")}</div>
          {related.map((i) => (
            <Link key={i.incident_id} href={`/incidents/${i.incident_id}`} className="flex items-center gap-2 text-sm hover:underline">
              <span className="mono text-accent">{i.incident_id}</span><span className="truncate text-zinc-300">{i.summary}</span>
            </Link>
          ))}
        </div>
      )}
      <button className="btn-primary mt-4 w-full" onClick={onTicket}><TicketPlus className="h-4 w-4" /> {t("Create ticket for this part")}</button>
    </div>
  );
}

export default function EquipmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const t = useT();
  const { me } = useMe();
  const eq = useApi<Equipment>(`mes/equipment/${encodeURIComponent(id)}`, 5000);
  const inc = useApi<OpenIncident[]>(`incidents?status=Open&search=${encodeURIComponent(id)}&limit=50`, 15000);
  const [selected, setSelected] = useState<string | null>(null);
  const [composing, setComposing] = useState<string | null>(null);

  const model = useMemo(() => (eq.data ? machineModel(eq.data.eq_type) : null), [eq.data?.eq_type]); // eslint-disable-line react-hooks/exhaustive-deps
  const tickets = useMemo(() => (inc.data ?? []).filter((i) => i.ci_name === id), [inc.data, id]);
  const faults = useMemo(() => (model && eq.data ? findFaults(model, eq.data, tickets) : []), [model, eq.data, tickets]);

  if (eq.error) return <ErrorBox error={eq.error} onRetry={eq.reload} />;
  if (!eq.data || !model) return <Loading />;
  const e = eq.data;
  const part = selected ? model.parts.find((p) => p.id === selected) ?? null : null;
  const composePart = composing ? model.parts.find((p) => p.id === composing) ?? null : null;
  const faultOf = (pid: string) => faults.find((f) => f.partId === pid);
  const mayTicket = canDo(me, "operator");

  return (
    <>
      <Link href="/mes" className="mb-3 inline-flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-200">
        <ArrowLeft className="h-4 w-4" /> {t("Equipment & lots")}
      </Link>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <Cpu className="h-7 w-7 text-accent" strokeWidth={1.75} />
          <div>
            <h1 className="flex items-center gap-3 text-2xl font-semibold text-zinc-50"><span className="mono">{e.equipment_id}</span>
              <span className="text-base font-normal text-zinc-500">{t(model.title)} · {e.area} · {e.operation}</span></h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <StateSignal s={e.state} />
          <span className={e.interface_status === "Online" ? "text-zinc-400" : "font-semibold text-alarm-text"}>{t("Interface")}: {t(e.interface_status)}</span>
          <span className={e.heartbeat_age_sec > 600 ? "font-semibold text-alarm-text" : "text-zinc-400"}>{t("Heartbeat")}: {e.heartbeat_age_sec} s</span>
          <span className="mono text-zinc-400">{e.current_recipe}</span>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="h-[560px] xl:col-span-2 xl:h-[640px]">
          <MachineViewer model={model} faults={faults} state={e.state} selected={selected} t={t} title={e.equipment_id}
                         onSelect={(pid) => { setSelected(pid); if (!pid) setComposing(null); }}
                         onDouble={(pid) => { setSelected(pid); if (mayTicket) setComposing(pid); }} />
        </div>

        <div className="space-y-4">
          {composePart && (
            <TicketComposer key={composePart.id} eq={e} part={composePart} fault={faultOf(composePart.id)} onClose={() => setComposing(null)} />
          )}
          {part ? (
            <PartBlock eq={e} part={part} fault={faultOf(part.id)} tickets={tickets}
                       onTicket={() => setComposing(part.id)} onClose={() => setSelected(null)} />
          ) : (
            <Card title={faults.length ? t("What is wrong on this machine ({n})", { n: faults.length }) : "Machine check"} icon={Wrench}>
              {faults.length === 0 ? (
                <div className="flex items-center gap-2 text-sm text-zinc-400"><CheckCircle2 className="h-5 w-5 text-ok" /> {t("No fault found. All parts normal.")}</div>
              ) : (
                <ul className="space-y-2">
                  {faults.map((f) => {
                    const p = model.parts.find((x) => x.id === f.partId)!;
                    return (
                      <li key={f.partId}>
                        <button onClick={() => setSelected(f.partId)} onDoubleClick={() => mayTicket && setComposing(f.partId)}
                                className={`w-full rounded border border-l-4 p-3 text-left transition-colors hover:bg-rowhover ${f.level === "alarm" ? "border-alarm" : "border-warn"}`}>
                          <div className="text-sm font-semibold text-zinc-100">{t(p.name)}</div>
                          <div className="text-sm text-zinc-400">{t(f.reason, f.vars)}</div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-3 text-xs text-zinc-500">{t("Click a part in the model to see what it does. Double-click it to report a problem.")}</p>
            </Card>
          )}

          <Card title="Open tickets on this machine" icon={TicketCheck} pad={false}>
            {tickets.length === 0 ? <Empty text="No open tickets" /> : (
              <ul className="divide-y divide-line">
                {tickets.map((i) => (
                  <li key={i.incident_id}>
                    <Link href={`/incidents/${i.incident_id}`} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-rowhover">
                      <span className="mono text-accent">{i.incident_id}</span>
                      <PriorityBadge p={i.priority} />
                      <span className="min-w-0 flex-1 truncate text-zinc-200">{i.summary}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <Card title="Lots on this machine" icon={Boxes} className="mt-4" pad={false}>
        {(e.lots ?? []).length === 0 ? <Empty text="No lots" /> : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>{t("Lot")}</th><th>{t("Status")}</th><th>{t("Product")}</th><th>{t("Recipe required")}</th><th>{t("Qty")}</th><th>{t("Hold")}</th><th>{t("Updated")}</th></tr></thead>
              <tbody>
                {e.lots!.map((l) => (
                  <tr key={l.lot_id}>
                    <td className="mono font-semibold text-zinc-100">{l.lot_id}</td>
                    <td><StatusSignal s={l.status} /></td>
                    <td>{(l as { product?: string }).product}</td>
                    <td className={`mono ${l.recipe_required !== e.current_recipe ? "font-semibold text-warn-text" : "text-zinc-400"}`}>{l.recipe_required}</td>
                    <td className="tabular-nums">{(l as { qty?: number }).qty?.toLocaleString()}</td>
                    <td>{l.hold_code ? <Badge color="red">{l.hold_code}</Badge> : <span className="text-zinc-600">-</span>}</td>
                    <td className="text-zinc-500">{ago((l as { updated_at?: string }).updated_at)}</td>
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
