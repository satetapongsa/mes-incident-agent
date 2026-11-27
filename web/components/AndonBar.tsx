"use client";
// Andon strip: the plant state on every page. Grey = normal; red / amber / blue only when someone must look.
import Link from "next/link";
import Notifications from "./Notifications";
import { Bot, ClipboardCheck, Cpu, Factory, Languages, LogOut, Menu, PauseCircle, Siren, UserRound } from "lucide-react";
import { post, resetMe, useApi, useMe } from "@/lib/api";
import { useLang } from "@/lib/i18n";

interface Kpis { equipment_alerts: number; lots_on_hold: number; pending_approvals: number; open_high_priority: number }
interface Status { database: boolean; mcp_server: boolean; agent: boolean; auto: { enabled: boolean; current_incident: string | null } }

type Level = "normal" | "alarm" | "warn" | "info";
const LEVEL: Record<Level, string> = {
  normal: "border-steel-600 bg-steel-700 text-steel-100",
  alarm: "border-[#e0213f] bg-[#c4122f] text-white",
  warn: "border-[#f0a800] bg-[#d99000] text-[#1b1300]",
  info: "border-[#2f74b5] bg-[#1d5c96] text-white",
};

function Cell({ href, level, icon: Icon, value, label }: {
  href: string; level: Level; icon: typeof Cpu; value: string | number; label: string;
}) {
  return (
    <Link href={href} title={label}
          className={`flex h-9 min-w-0 items-center gap-2 rounded-sm border px-3 text-sm font-semibold transition-[filter] hover:brightness-110 ${LEVEL[level]}`}>
      <Icon className="h-4 w-4 shrink-0" />
      <span className="whitespace-nowrap tabular-nums">{value}</span>
      {label && <span className="hidden truncate font-medium xl:inline">{label}</span>}
    </Link>
  );
}

export default function AndonBar({ onMenu }: { onMenu: () => void }) {
  const { t, lang, setLang } = useLang();
  const { me } = useMe();
  const { data: k } = useApi<Kpis>("analytics/kpis", 10000);
  const { data: st, error } = useApi<Status>("status", 10000);
  const systemOk = !error && (!st || (st.database && st.mcp_server && st.agent));

  async function signOut() {
    await post("auth/logout").catch(() => {});
    resetMe();
    window.location.href = "/login";
  }

  return (
    <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center gap-2 border-b border-black/30 bg-steel px-3 text-steel-100">
      <button className="grid h-10 w-10 place-items-center rounded-sm hover:bg-steel-700 lg:hidden" onClick={onMenu} aria-label={t("Menu")}>
        <Menu className="h-5 w-5" />
      </button>
      <Link href="/" className="mr-2 flex shrink-0 items-center gap-2.5">
        <span className="grid h-8 w-8 place-items-center rounded-sm bg-steel-100"><Factory className="h-[18px] w-[18px] text-steel" /></span>
        <span className="hidden leading-tight sm:block">
          <span className="block text-sm font-semibold text-white">MES Incident Agent</span>
          <span className="block text-xs text-steel-300">{t("Backend site · Operations")}</span>
        </span>
      </Link>

      <nav aria-label={t("Plant status")} className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto">
        {!systemOk && <Cell href="/" level="alarm" icon={Siren} value="!" label={t("System offline")} />}
        <Cell href="/mes" level={k?.equipment_alerts ? "alarm" : "normal"} icon={Cpu} value={k?.equipment_alerts ?? "-"}
              label={k?.equipment_alerts ? t("Equipment alarms") : t("Equipment normal")} />
        <Cell href="/mes" level={k?.lots_on_hold ? "warn" : "normal"} icon={PauseCircle} value={k?.lots_on_hold ?? "-"} label={t("Lots on hold")} />
        <Cell href="/incidents" level={k?.open_high_priority ? "alarm" : "normal"} icon={Siren} value={k?.open_high_priority ?? "-"} label={t("Urgent tickets")} />
        <Cell href="/approvals" level={k?.pending_approvals ? "warn" : "normal"} icon={ClipboardCheck} value={k?.pending_approvals ?? "-"} label={t("Waiting for approval")} />
        <Cell href={st?.auto.current_incident ? `/incidents/${st.auto.current_incident}` : "/incidents"}
              level={st?.auto.current_incident ? "info" : "normal"} icon={Bot}
              value={st?.auto.current_incident ? t("AI working on {id}", { id: st.auto.current_incident })
                : `${t("AI auto mode")}: ${st?.auto.enabled ? t("ON") : t("OFF")}`}
              label="" />
      </nav>

      <div className="flex shrink-0 items-center gap-1">
        {me && <Notifications user={me.email} />}
        <button className="flex h-10 items-center gap-1.5 rounded-sm px-2.5 text-sm font-semibold hover:bg-steel-700"
                onClick={() => setLang(lang === "th" ? "en" : "th")} title={t("Change language")}>
          <Languages className="h-4 w-4" /> {lang === "th" ? "TH" : "EN"}
        </button>
        {me && (
          <div className="flex items-center gap-1 border-l border-steel-600 pl-2">
            <UserRound className="hidden h-4 w-4 text-steel-300 md:block" />
            <div className="hidden max-w-[160px] leading-tight md:block">
              <div className="truncate text-sm font-semibold text-white" title={me.email}>{me.local ? t("Local demo") : me.full_name || me.email}</div>
              <div className="text-xs text-steel-300">{t(me.app_role)}</div>
            </div>
            {!me.local && (
              <button className="grid h-10 w-10 place-items-center rounded-sm hover:bg-steel-700" onClick={signOut}
                      title={t("Sign out")} aria-label={t("Sign out")}>
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
