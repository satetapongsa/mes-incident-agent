"use client";
import type { ReactNode } from "react";
import { AlertTriangle, Inbox, Loader2, RotateCw, type LucideIcon } from "lucide-react";
import { useT } from "@/lib/i18n";

/** Translate when it is a plain string; leave elements as they are. */
function useTx() {
  const t = useT();
  return (v: ReactNode) => (typeof v === "string" ? t(v) : v);
}

export function Card({ title, icon: Icon, right, children, className = "", pad = true }: {
  title?: ReactNode; icon?: LucideIcon; right?: ReactNode; children: ReactNode; className?: string; pad?: boolean;
}) {
  const tx = useTx();
  return (
    <section className={`card ${className}`}>
      {title !== undefined && (
        <div className="card-h">
          <h2 className="card-t">{Icon && <Icon className="h-[18px] w-[18px] text-zinc-500" />}{tx(title)}</h2>
          {right}
        </div>
      )}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function PageTitle({ title, sub, icon: Icon, right }: { title: string; sub?: string; icon?: LucideIcon; right?: ReactNode }) {
  const t = useT();
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
      <div className="flex items-center gap-3">
        {Icon && <Icon className="h-7 w-7 shrink-0 text-accent" strokeWidth={1.75} />}
        <div>
          <h1 className="text-2xl font-semibold leading-tight text-zinc-50">{t(title)}</h1>
          {sub && <p className="mt-1 max-w-3xl text-sm text-zinc-500">{t(sub)}</p>}
        </div>
      </div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}

const tone: Record<string, string> = {
  red: "border-rose-500/60 bg-rose-500/10 text-rose-300",
  orange: "border-orange-500/60 bg-orange-500/10 text-orange-300",
  amber: "border-amber-500/60 bg-amber-500/10 text-amber-300",
  yellow: "border-yellow-500/60 bg-yellow-500/10 text-yellow-300",
  green: "border-emerald-500/60 bg-emerald-500/10 text-emerald-300",
  blue: "border-sky-500/60 bg-sky-500/10 text-sky-300",
  purple: "border-violet-500/60 bg-violet-500/10 text-violet-300",
  teal: "border-teal-500/60 bg-teal-500/10 text-teal-300",
  gray: "border-zinc-700 bg-raised text-zinc-300",
};

export function Badge({ children, color = "gray", className = "" }: { children: ReactNode; color?: string; className?: string }) {
  return (
    <span className={`inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-sm border px-2 text-xs font-semibold ${tone[color] ?? tone.gray} ${className}`}>
      {children}
    </span>
  );
}

const dotTone: Record<string, string> = {
  red: "bg-alarm", orange: "bg-orange-500", amber: "bg-warn", yellow: "bg-yellow-500", green: "bg-ok",
  blue: "bg-sky-500", purple: "bg-violet-500", teal: "bg-teal-500", gray: "bg-zinc-600", steel: "bg-zinc-300",
};

/** Status with a small signal light, like a tower light. */
export function Signal({ color, children }: { color: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${dotTone[color] ?? dotTone.gray}`} />
      {children}
    </span>
  );
}

export function PriorityBadge({ p }: { p: number }) {
  const t = useT();
  const m: Record<number, [string, string]> = { 1: ["P1 Critical", "red"], 2: ["P2 High", "orange"], 3: ["P3 Medium", "gray"], 4: ["P4 Low", "gray"] };
  const [label, c] = m[p] ?? [`P${p}`, "gray"];
  return <Badge color={c}>{t(label)}</Badge>;
}

// ISA-101: normal states stay grey, only what needs a person gets a color
const statusColor: Record<string, string> = {
  New: "blue", Assigned: "gray", "In Progress": "gray", Pending: "orange", Resolved: "green", Closed: "gray",
  Approved: "gray", Rejected: "gray", Executed: "green", Failed: "red", Running: "blue", Completed: "green", Timeout: "red",
  Waiting: "gray", Hold: "red", Escalated: "purple",
};

export function StatusBadge({ s }: { s: string }) {
  return <Badge color={statusColor[s] ?? "gray"}>{useT()(s)}</Badge>;
}

export function StatusSignal({ s }: { s: string }) {
  return <Signal color={statusColor[s] ?? "gray"}>{useT()(s)}</Signal>;
}

export function RiskBadge({ r }: { r: string }) {
  const t = useT();
  return <Badge color={r === "high" ? "red" : r === "medium" ? "orange" : "gray"}>{t("Risk")}: {t(r)}</Badge>;
}

export const stateColor: Record<string, string> = {
  Productive: "steel", Standby: "gray", Down: "red", Engineering: "purple", Online: "steel", Offline: "amber", Timeout: "red",
};

export function StateSignal({ s }: { s: string }) {
  return <Signal color={stateColor[s] ?? "gray"}>{useT()(s)}</Signal>;
}

export function Loading({ text = "Loading" }: { text?: string }) {
  return (
    <div className="flex items-center gap-2 py-8 text-sm text-zinc-500">
      <Loader2 className="h-4 w-4 animate-spin text-accent" />
      {useT()(text)}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: string; onRetry?: () => void }) {
  const t = useT();
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded border border-l-4 border-alarm bg-alarm/10 px-3 py-2.5 text-sm text-alarm-text">
      <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 shrink-0" /> {t(error)}</span>
      {onRetry && <button className="btn h-9" onClick={onRetry}><RotateCw className="h-4 w-4" /> {t("Retry")}</button>}
    </div>
  );
}

export function Empty({ text, icon: Icon = Inbox }: { text: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-zinc-500">
      <Icon className="h-7 w-7 text-zinc-700" strokeWidth={1.5} />
      {useT()(text)}
    </div>
  );
}

export function Kpi({ label, value, unit, hint, icon: Icon, color = "text-zinc-50" }: {
  label: string; value: ReactNode; unit?: string; hint?: string; icon: LucideIcon; color?: string;
}) {
  const t = useT();
  return (
    <div className="card flex h-full items-start gap-3 p-4">
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-zinc-500" />
      <div className="min-w-0">
        <div className="text-sm font-medium text-zinc-400">{t(label)}</div>
        <div className={`mt-1 text-3xl font-semibold tabular-nums ${color}`}>
          {value ?? "-"}
          {unit && <span className="ml-1 text-sm font-normal text-zinc-500">{t(unit)}</span>}
        </div>
        {hint && <div className="mt-0.5 truncate text-xs text-zinc-500">{hint}</div>}
      </div>
    </div>
  );
}

export function Json({ value }: { value: unknown }) {
  return (
    <pre className="max-h-72 overflow-auto rounded border border-line bg-raised p-2.5 font-mono text-xs leading-relaxed text-zinc-300">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-zinc-300">{useT()(label)}</span>
      {children}
    </label>
  );
}
