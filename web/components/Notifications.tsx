"use client";
// Bell in the top bar: unread count, a drop-down list, and pop-up toasts for anything new while the page is open.
// Read / unread = the ids this browser has already seen (localStorage, per account).
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellRing, CheckCheck, ClipboardCheck, Cpu, ListTodo, Siren, Users, X, type LucideIcon } from "lucide-react";
import { useApi } from "@/lib/api";
import { useT } from "@/lib/i18n";

export interface Note {
  id: string; kind: string; level: "alarm" | "warn" | "info" | "ok"; title: string; text: string;
  vars?: Record<string, string | number>; href: string; at: string;
}

const ICON: Record<string, LucideIcon> = { approval: ClipboardCheck, ticket: Siren, machine: Cpu, task: ListTodo, activity: Users };
const DOT: Record<Note["level"], string> = { alarm: "bg-alarm", warn: "bg-warn", info: "bg-accent", ok: "bg-ok" };

function ago(iso: string, t: ReturnType<typeof useT>) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return t("just now");
  if (s < 3600) return t("{n} min ago", { n: Math.floor(s / 60) });
  if (s < 86400) return t("{n} h ago", { n: Math.floor(s / 3600) });
  return t("{n} d ago", { n: Math.floor(s / 86400) });
}

export default function Notifications({ user }: { user: string }) {
  const t = useT();
  const { data } = useApi<Note[]>("notifications", 15000);
  const key = `mia_seen_${user}`;
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [toasts, setToasts] = useState<Note[]>([]);
  const known = useRef<Set<string> | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      setSeen(new Set(JSON.parse(localStorage.getItem(key) ?? "[]")));
    } catch {
      setSeen(new Set());
    }
  }, [key]);

  // pop up what arrived since the last poll (not the backlog on first load)
  useEffect(() => {
    if (!data) return;
    if (known.current) {
      const fresh = data.filter((n) => !known.current!.has(n.id));
      if (fresh.length) setToasts((cur) => [...fresh.slice(0, 3), ...cur].slice(0, 3));
    }
    known.current = new Set(data.map((n) => n.id));
  }, [data]);

  useEffect(() => {
    if (!toasts.length) return;
    const id = setTimeout(() => setToasts((cur) => cur.slice(0, -1)), 8000);
    return () => clearTimeout(id);
  }, [toasts]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const list = useMemo(() => data ?? [], [data]);
  const unread = list.filter((n) => !seen.has(n.id)).length;

  function markAll() {
    const next = new Set([...seen, ...list.map((n) => n.id)]);
    const keep = [...next].slice(-400);
    localStorage.setItem(key, JSON.stringify(keep));
    setSeen(new Set(keep));
  }
  function markOne(id: string) {
    const keep = [...new Set([...seen, id])].slice(-400);
    localStorage.setItem(key, JSON.stringify(keep));
    setSeen(new Set(keep));
  }

  const Item = ({ n, compact }: { n: Note; compact?: boolean }) => {
    const Icon = ICON[n.kind] ?? Bell;
    const isNew = !seen.has(n.id);
    return (
      <Link href={n.href} onClick={() => { markOne(n.id); setOpen(false); setToasts((c) => c.filter((x) => x.id !== n.id)); }}
            className={`flex gap-3 px-3 py-2.5 text-left transition-colors hover:bg-rowhover ${compact ? "" : "border-b border-line"} ${isNew && !compact ? "bg-accent/5" : ""}`}>
        <span className="relative mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded bg-raised">
          <Icon className="h-4 w-4 text-zinc-400" />
          <span className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ${DOT[n.level]}`} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={`text-sm ${isNew ? "font-semibold text-zinc-100" : "text-zinc-300"}`}>{t(n.title)}</span>
            <span className="shrink-0 text-xs text-zinc-500">{ago(n.at, t)}</span>
          </span>
          <span className="block truncate text-sm text-zinc-500">{t(n.text, n.vars)}</span>
        </span>
      </Link>
    );
  };

  return (
    <>
      <div ref={box} className="relative">
        <button className="relative grid h-10 w-10 place-items-center rounded-sm hover:bg-steel-700" onClick={() => setOpen(!open)}
                aria-label={t("Notifications")} aria-expanded={open} title={t("Notifications")}>
          {unread ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          {unread > 0 && (
            <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-alarm px-1 text-[11px] font-bold leading-none text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
        {open && (
          <div className="absolute right-0 top-12 z-50 w-[380px] max-w-[92vw] overflow-hidden rounded-md border border-line bg-panel text-zinc-200 shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-3 py-2">
              <span className="text-sm font-semibold text-zinc-100">{t("Notifications")} {unread > 0 && <span className="text-zinc-500">({unread})</span>}</span>
              <button className="btn-ghost h-8 text-xs" onClick={markAll} disabled={!unread}><CheckCheck className="h-4 w-4" /> {t("Mark all as read")}</button>
            </div>
            <div className="max-h-[60vh] overflow-y-auto">
              {!data ? <div className="p-4 text-sm text-zinc-500">{t("Loading...")}</div>
                : list.length === 0 ? <div className="p-6 text-center text-sm text-zinc-500">{t("Nothing needs you right now")}</div>
                : list.map((n) => <Item key={n.id} n={n} />)}
            </div>
          </div>
        )}
      </div>

      {/* toasts */}
      <div className="pointer-events-none fixed right-4 top-16 z-50 flex w-[360px] max-w-[92vw] flex-col gap-2" aria-live="polite">
        {toasts.map((n) => (
          <div key={n.id} className={`pointer-events-auto overflow-hidden rounded-md border border-line border-l-4 bg-panel text-zinc-200 shadow-xl ${n.level === "alarm" ? "border-l-alarm" : n.level === "warn" ? "border-l-warn" : n.level === "ok" ? "border-l-ok" : "border-l-accent"}`}>
            <div className="flex items-start">
              <div className="min-w-0 flex-1"><Item n={n} compact /></div>
              <button className="grid h-8 w-8 place-items-center text-zinc-500 hover:text-zinc-200" aria-label={t("Close")}
                      onClick={() => setToasts((c) => c.filter((x) => x.id !== n.id))}><X className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
