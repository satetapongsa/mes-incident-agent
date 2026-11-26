"use client";
import { useState } from "react";
import { CircleCheck, CircleX, Loader2, RotateCcw, TriangleAlert } from "lucide-react";
import { fmt, post, useApi, useUser } from "@/lib/api";
import { Card } from "@/components/ui";
import { useT } from "@/lib/i18n";

interface Baseline {
  enabled: boolean;
  baseline: { baseline_at: string | null; incidents: number; lots: number } | null;
}

interface ResetResult {
  baseline_at: string;
  incidents: number;
  open_incidents: number;
  lots: number;
  lots_on_hold: number;
  equipment: number;
}

/** "Prepare demo": puts tickets, lots, equipment, approvals and audit back to the seeded state. */
export function DemoReset({ onDone }: { onDone?: () => void }) {
  const t = useT();
  const info = useApi<Baseline>("demo/baseline");
  const [user] = useUser();
  const [step, setStep] = useState<"idle" | "confirm" | "busy">("idle");
  const [res, setRes] = useState<{ ok: true; r: ResetResult } | { ok: false; error: string } | null>(null);

  async function reset() {
    setStep("busy");
    setRes(null);
    try {
      const r = await post<ResetResult>("demo/reset", { user });
      setRes({ ok: true, r });
      onDone?.();
    } catch (e) {
      setRes({ ok: false, error: (e as Error).message });
    } finally {
      setStep("idle");
    }
  }

  const disabled = info.data ? !info.data.enabled : false;
  const at = info.data?.baseline?.baseline_at;

  return (
    <Card title="Prepare demo" icon={RotateCcw} className="mt-6">
      <p className="mb-3 text-sm text-zinc-500">
        {t("Puts all tickets, AI runs, approvals, history, lots and equipment back to the starting data, so the demo can be repeated in a few seconds.")}
        {at && <> {t("Starting data from {at}: {n} tickets, {l} lots.", { at: fmt(at), n: info.data?.baseline?.incidents ?? 0, l: info.data?.baseline?.lots ?? 0 })}</>}
      </p>

      {disabled ? (
        <div className="flex items-center gap-2 text-sm text-zinc-500">
          <TriangleAlert className="h-4 w-4" /> {t("Turned off on this machine (DEMO_RESET_ENABLED is not true).")}
        </div>
      ) : step === "confirm" ? (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-amber-900 bg-amber-950/30 px-3 py-2.5 text-sm text-amber-100">
          <TriangleAlert className="h-4 w-4 text-accent" />
          {t("Every ticket and approval made since then is deleted. Continue?")}
          <button className="btn-ok" onClick={reset}><RotateCcw className="h-4 w-4" /> {t("Yes, reset demo data")}</button>
          <button className="btn" onClick={() => setStep("idle")}>{t("Cancel")}</button>
        </div>
      ) : (
        <button className="btn" disabled={step === "busy"} onClick={() => setStep("confirm")}>
          {step === "busy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
          {step === "busy" ? t("Resetting") : t("Reset demo data")}
        </button>
      )}

      {res && (
        <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-md border px-3 py-2.5 text-sm ${res.ok ? "border-emerald-900 bg-emerald-950/30 text-emerald-200" : "border-rose-900 bg-rose-950/40 text-rose-200"}`}>
          {res.ok ? <CircleCheck className="h-4 w-4" /> : <CircleX className="h-4 w-4" />}
          {res.ok
            ? t("Demo data restored: {n} tickets ({o} open), {l} lots ({h} on hold). Recorded as {u}.", { n: res.r.incidents, o: res.r.open_incidents, l: res.r.lots, h: res.r.lots_on_hold, u: user })
            : `${t("Reset failed")}: ${res.error}`}
        </div>
      )}
    </Card>
  );
}
