"use client";
import { BrainCircuit, Check, Database, KeyRound, Languages, Palette, PlugZap, Settings as SettingsIcon, Wrench, type LucideIcon } from "lucide-react";
import { useApi, useMe } from "@/lib/api";
import { useLang, type Lang } from "@/lib/i18n";
import { useTheme, type Theme } from "@/lib/theme";
import { Card, PageTitle } from "@/components/ui";

/** Small picture of a theme, drawn with that theme's own colors (data-theme on the preview box). */
function Preview({ theme }: { theme: Theme }) {
  return (
    <div data-theme={theme} className="overflow-hidden rounded border border-line bg-ink" aria-hidden>
      <div className="flex h-6 items-center gap-1 bg-steel px-2">
        <span className="h-3 w-10 rounded-sm bg-steel-700" />
        <span className="h-3 w-8 rounded-sm bg-alarm" />
        <span className="h-3 w-8 rounded-sm bg-warn" />
        <span className="h-3 w-8 rounded-sm bg-steel-700" />
      </div>
      <div className="flex">
        <div className="w-12 space-y-1 bg-steel p-1.5">
          <span className="block h-2 rounded-sm bg-nav-active/70" />
          <span className="block h-2 rounded-sm bg-steel-600" />
          <span className="block h-2 rounded-sm bg-steel-600" />
        </div>
        <div className="flex-1 space-y-1.5 p-2">
          <div className="flex gap-1.5">
            <span className="h-8 flex-1 rounded-sm border border-line border-l-4 border-l-warn bg-panel" />
            <span className="h-8 flex-1 rounded-sm border border-line border-l-4 border-l-alarm bg-panel" />
          </div>
          <span className="block h-10 rounded-sm border border-line bg-panel" />
          <span className="block h-4 w-16 rounded-sm bg-accent" />
        </div>
      </div>
    </div>
  );
}

interface Status { database: boolean; remedy_api: boolean; mcp_server: boolean; agent: boolean; llm_mode: string; provider: string; model: string | null }

/** One connection: green dot when it works, red when it does not, grey while checking. */
function Conn({ ok, icon: Icon, name, detail }: { ok: boolean | null; icon: LucideIcon; name: string; detail: string }) {
  const t = useLang().t;
  return (
    <div className="flex items-center gap-3 rounded border border-line bg-raised px-4 py-3">
      <span className={`h-3 w-3 shrink-0 rounded-full ${ok === null ? "bg-zinc-600" : ok ? "bg-[#22c55e] shadow-[0_0_0_3px_rgba(34,197,94,0.2)]" : "bg-alarm shadow-[0_0_0_3px_rgba(196,18,47,0.2)]"}`} />
      <Icon className="h-5 w-5 shrink-0 text-zinc-500" />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-zinc-100">{name}</div>
        <div className="truncate text-xs text-zinc-500">{detail}</div>
      </div>
      <span className={`text-sm font-semibold ${ok === null ? "text-zinc-500" : ok ? "text-ok" : "text-alarm-text"}`}>
        {ok === null ? t("Checking") : ok ? t("Connected") : t("Not connected")}
      </span>
    </div>
  );
}

function Connections() {
  const t = useLang().t;
  const { data: st, error } = useApi<Status>("status", 10000);
  const { me, authEnabled } = useMe();
  const v = (x: boolean | undefined) => (error ? false : st ? !!x : null);
  return (
    <Card title="Connection status" icon={PlugZap}>
      <div className="grid gap-3 md:grid-cols-2">
        <Conn ok={v(st?.database && st?.remedy_api)} icon={Database} name="Oracle + Remedy API"
              detail={t("Tickets, lots and equipment (PL/SQL)")} />
        <Conn ok={v(st?.mcp_server)} icon={Wrench} name={t("MCP tools")} detail={t("Read tools the AI uses to check the MES")} />
        <Conn ok={v(st?.agent)} icon={BrainCircuit}
              name={st?.llm_mode === "llm" ? `AI: ${st.provider}` : t("AI: offline mode")}
              detail={st?.model ?? t("Rule-based planner, works without internet")} />
        <Conn ok={me ? authEnabled : null} icon={KeyRound} name="Supabase"
              detail={authEnabled ? t("Sign-in, departments, tasks and history") : t("Not configured - local demo mode")} />
      </div>
    </Card>
  );
}

const THEMES: [Theme, string, string][] = [
  ["light", "Factory HMI (new)", "Light grey screen in the style of ISA-101 control rooms. Color only when something is wrong. Best in bright rooms and on projectors."],
  ["dark", "Dark industrial (classic)", "The original dark look. Easy on the eyes in dim control rooms."],
];

const LANGS: [Lang, string, string][] = [
  ["th", "ไทย", "Thai menus, buttons and messages"],
  ["en", "English", "English menus, buttons and messages"],
];

export default function Settings() {
  const { t, lang, setLang } = useLang();
  const [theme, setTheme] = useTheme();

  return (
    <>
      <PageTitle title="Settings" icon={SettingsIcon} sub="How this screen looks for you. Saved in this browser only." />
      <div className="space-y-4">
        <Connections />
        <Card title="Theme" icon={Palette}>
          <div role="radiogroup" aria-label={t("Theme")} className="grid gap-4 md:grid-cols-2">
            {THEMES.map(([id, name, text]) => {
              const on = theme === id;
              return (
                <button key={id} role="radio" aria-checked={on} onClick={() => setTheme(id)}
                        className={`rounded border-2 p-3 text-left transition-colors ${on ? "border-accent bg-accent/5" : "border-line hover:border-zinc-600"}`}>
                  <Preview theme={id} />
                  <div className="mt-3 flex items-center gap-2 text-base font-semibold text-zinc-100">
                    {t(name)} {on && <span className="ml-auto inline-flex items-center gap-1 text-sm text-accent"><Check className="h-4 w-4" /> {t("In use")}</span>}
                  </div>
                  <p className="mt-1 text-sm text-zinc-500">{t(text)}</p>
                </button>
              );
            })}
          </div>
        </Card>

        <Card title="Language" icon={Languages}>
          <div role="radiogroup" aria-label={t("Language")} className="grid gap-3 sm:grid-cols-2">
            {LANGS.map(([id, name, text]) => {
              const on = lang === id;
              return (
                <button key={id} role="radio" aria-checked={on} onClick={() => setLang(id)}
                        className={`flex items-center gap-3 rounded border-2 p-4 text-left transition-colors ${on ? "border-accent bg-accent/5" : "border-line hover:border-zinc-600"}`}>
                  <span className={`grid h-5 w-5 place-items-center rounded-full border-2 ${on ? "border-accent" : "border-zinc-600"}`}>
                    {on && <span className="h-2.5 w-2.5 rounded-full bg-accent" />}
                  </span>
                  <span>
                    <span className="block text-base font-semibold text-zinc-100">{name}</span>
                    <span className="block text-sm text-zinc-500">{t(text)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </>
  );
}
