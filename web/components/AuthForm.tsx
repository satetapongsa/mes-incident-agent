"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { BadgeCheck, Factory, HardHat, Languages, Loader2, LogIn, UserPlus, Wrench, Zap, type LucideIcon } from "lucide-react";
import { post, resetMe } from "@/lib/api";
import { useLang } from "@/lib/i18n";

/** Sign-in / sign-up card. The password goes to our server, which passes it to Supabase Auth. */
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { t, lang, setLang } = useLang();
  const [f, setF] = useState({ full_name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const signup = mode === "signup";
  const [demo, setDemo] = useState(false);
  const [demoBusy, setDemoBusy] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()).then((j) => setDemo(!!j?.demo_login)).catch(() => {});
  }, []);

  function goNext() {
    resetMe();
    const next = new URLSearchParams(window.location.search).get("next");
    // only same-site paths (no open redirect)
    window.location.href = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
  }

  async function quick(role: string) {
    setDemoBusy(role);
    setErr(null);
    try {
      await post("auth/demo", { role });
      goNext();
    } catch (e2) {
      setErr((e2 as Error).message);
      setDemoBusy(null);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      await post(`auth/${mode}`, signup ? f : { email: f.email, password: f.password });
      goNext();
    } catch (e2) {
      setErr((e2 as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="w-full max-w-sm">
      <div className="mb-6 flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded bg-steel"><Factory className="h-5 w-5 text-steel-100" /></div>
        <div className="flex-1">
          <div className="text-lg font-semibold text-zinc-50">MES Incident Agent</div>
          <div className="text-sm text-zinc-500">{t("Backend site · Operations")}</div>
        </div>
        <button type="button" className="btn-ghost h-10" onClick={() => setLang(lang === "th" ? "en" : "th")} title={t("Change language")}>
          <Languages className="h-4 w-4" /> {lang === "th" ? "TH" : "EN"}
        </button>
      </div>
      {demo && (
        <div className="mb-4 rounded-md border-2 border-accent/60 bg-panel p-4">
          <div className="mb-1 flex items-center gap-2 text-base font-semibold text-zinc-50"><Zap className="h-4 w-4 text-accent" /> {t("Quick demo sign-in")}</div>
          <p className="mb-3 text-sm text-zinc-500">{t("One click, no password. Pick the role you want to show.")}</p>
          <div className="grid gap-2">
            {([["operator", "Operator", "Opens tickets, sees the floor", HardHat],
               ["engineer", "Engineer", "Runs the AI and approves fixes", Wrench],
               ["supervisor", "Supervisor", "Everything, plus auto mode and reset", BadgeCheck]] as [string, string, string, LucideIcon][]).map(([r, name, what, Icon]) => (
              <button key={r} type="button" disabled={!!demoBusy} onClick={() => quick(r)}
                      className="flex items-center gap-3 rounded border border-line bg-raised px-3 py-2.5 text-left transition-colors hover:border-accent disabled:opacity-50">
                {demoBusy === r ? <Loader2 className="h-5 w-5 animate-spin text-accent" /> : <Icon className="h-5 w-5 text-zinc-400" />}
                <span><span className="block text-sm font-semibold text-zinc-100">{t(name)}</span><span className="block text-xs text-zinc-500">{t(what)}</span></span>
              </button>
            ))}
          </div>
        </div>
      )}
      <form onSubmit={submit} className="space-y-4 rounded-md border border-line bg-panel p-6">
        <h1 className="text-xl font-semibold text-zinc-50">{signup ? t("Create an account") : t("Sign in")}</h1>
        {signup && (
          <label className="block text-sm">
            <span className="mb-1 block text-zinc-400">{t("Full name")}</span>
            <input className="input w-full" required minLength={2} maxLength={80} autoComplete="name"
                   value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
          </label>
        )}
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-400">{t("Email")}</span>
          <input className="input w-full" type="email" required maxLength={254} autoComplete="email"
                 value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-zinc-400">{t("Password")} {signup && <span className="text-zinc-600">{t("(at least 8 characters)")}</span>}</span>
          <input className="input w-full" type="password" required minLength={8} maxLength={72}
                 autoComplete={signup ? "new-password" : "current-password"}
                 value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </label>
        {err && <div role="alert" className="rounded border border-l-4 border-alarm bg-alarm/10 px-3 py-2 text-sm text-alarm-text">{t(err)}</div>}
        <button className="btn-primary h-10 w-full justify-center" disabled={busy}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : signup ? <UserPlus className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
          {signup ? t("Create account") : t("Sign in")}
        </button>
        <p className="text-center text-sm text-zinc-500">
          {signup ? <>{t("Already have an account?")} <Link className="font-semibold text-accent hover:underline" href="/login">{t("Sign in")}</Link></>
                  : <>{t("New here?")} <Link className="font-semibold text-accent hover:underline" href="/signup">{t("Create an account")}</Link></>}
        </p>
      </form>
      {signup && <p className="mt-3 text-xs text-zinc-500">{t("The first account becomes admin. Others start as operator; an admin can change roles on the Team page.")}</p>}
    </div>
  );
}
