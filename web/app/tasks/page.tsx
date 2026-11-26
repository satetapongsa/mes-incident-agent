"use client";
import Link from "next/link";
import { useState } from "react";
import { Check, CheckCircle2, Clock, KanbanSquare, Loader2, Play, ShieldCheck, Sparkles, X } from "lucide-react";
import { ago, canDo, post, useApi, useMe } from "@/lib/api";
import { Badge, ErrorBox, Loading, PageTitle, PriorityBadge, RiskBadge } from "@/components/ui";
import { useT } from "@/lib/i18n";

interface Task {
  id: string; incident_id: string; action_id: number | null; action_type: string | null; title: string;
  ai_summary: string | null; risk: string | null; priority: number; status: string; done_note: string | null;
  created_at: string; started_at: string | null; done_at: string | null;
  department: { id: string; code: string; name: string } | null;
  assignee: { id: string; full_name: string; email: string } | null;
}

const COLS: [string, string, typeof Clock][] = [
  ["waiting_approval", "Waiting approval", ShieldCheck],
  ["todo", "To do", Clock],
  ["in_progress", "In progress", Play],
  ["done", "Done", CheckCircle2],
];

function TaskCard({ t, onChange }: { t: Task; onChange: () => void }) {
  const tr = useT();
  const { me } = useMe();
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [askNote, setAskNote] = useState(false);

  async function act(name: string, path: string, body: unknown = {}) {
    setBusy(name);
    setErr(null);
    try {
      await post(path, body);
      onChange();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  const engineer = canDo(me, "engineer");
  return (
    <div className="rounded-md border border-line bg-panel p-3">
      <div className="flex items-start gap-2">
        <PriorityBadge p={t.priority} />
        {t.risk && <RiskBadge r={t.risk} />}
        <span className="ml-auto text-xs text-zinc-500">{ago(t.done_at ?? t.started_at ?? t.created_at)}</span>
      </div>
      <Link href={`/incidents/${t.incident_id}`} className="mt-2 block text-sm font-semibold text-zinc-100 hover:text-accent hover:underline">{t.title}</Link>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        <Link href={`/incidents/${t.incident_id}`} className="mono text-accent hover:underline">{t.incident_id}</Link>
        {t.department && <Badge>{t.department.code}</Badge>}
        {t.assignee && <span>{t.assignee.full_name || t.assignee.email}</span>}
      </div>
      {t.ai_summary && (
        <button className="mt-2 flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200" onClick={() => setOpen(!open)}>
          <Sparkles className="h-3.5 w-3.5 text-accent" /> {open ? tr("Hide AI summary") : tr("Show AI summary")}
        </button>
      )}
      {open && <pre className="mt-2 whitespace-pre-wrap rounded bg-ink p-2 text-xs text-zinc-300">{t.ai_summary}</pre>}
      {t.done_note && t.status !== "in_progress" && <div className="mt-2 text-xs text-zinc-500">{t.done_note}</div>}

      <div className="mt-3 flex flex-wrap gap-2">
        {t.status === "waiting_approval" && t.action_id && (engineer ? (
          <>
            <button className="btn-ok h-8" disabled={!!busy} onClick={() => act("approve", `actions/${t.action_id}/approve`)}>
              {busy === "approve" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {tr("Approve")}
            </button>
            <button className="btn-bad h-8" disabled={!!busy}
                    onClick={() => act("reject", `actions/${t.action_id}/reject`, { comment: "Rejected from the task board" })}>
              {busy === "reject" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />} {tr("Reject")}
            </button>
          </>
        ) : <span className="text-xs text-zinc-500">{tr("Needs an engineer to approve")}</span>)}
        {t.status === "todo" && (
          <button className="btn h-8" disabled={!!busy} onClick={() => act("start", `tasks/${t.id}/start`)}>
            {busy === "start" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />} {tr("Start")}
          </button>
        )}
        {t.status === "in_progress" && !askNote && (
          <button className="btn-ok h-8" onClick={() => setAskNote(true)}><CheckCircle2 className="h-4 w-4" /> {tr("Done")}</button>
        )}
      </div>
      {t.status === "in_progress" && askNote && (
        <div className="mt-2 space-y-2">
          <textarea className="input w-full text-sm" rows={3} maxLength={2000} placeholder={tr("What was done? (goes to the ticket as resolution)")}
                    value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <button className="btn-ok h-8" disabled={!!busy || note.trim().length < 5}
                    onClick={() => act("done", `tasks/${t.id}/done`, { note })}>
              {busy === "done" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} {tr("Finish and resolve ticket")}
            </button>
            <button className="btn h-8" onClick={() => setAskNote(false)}>{tr("Cancel")}</button>
          </div>
        </div>
      )}
      {err && <div className="mt-2 text-xs text-rose-300">{err}</div>}
    </div>
  );
}

export default function Tasks() {
  const t = useT();
  const [scope, setScope] = useState("all");
  const tasks = useApi<Task[]>(`tasks?scope=${scope}`, 8000);
  const list = tasks.data ?? [];

  return (
    <>
      <PageTitle title="Tasks" icon={KanbanSquare}
                 sub="The agent turns every ticket into a task for the right department. People only approve, start and finish."
                 right={
                   <select className="input h-8" value={scope} onChange={(e) => setScope(e.target.value)}>
                     <option value="all">{t("All departments")}</option>
                     <option value="dept">{t("My departments")}</option>
                     <option value="mine">{t("Assigned to me")}</option>
                   </select>
                 } />
      {tasks.error ? <ErrorBox error={tasks.error} onRetry={tasks.reload} /> : !tasks.data ? <Loading /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLS.map(([status, label, Icon]) => {
            const items = list.filter((x) => x.status === status).slice(0, status === "done" ? 15 : 100);
            return (
              <section key={status} className="rounded-md border border-line bg-ink/60 p-3">
                <div className="mb-3 flex items-center gap-2 text-sm font-medium text-zinc-200">
                  <Icon className="h-4 w-4 text-accent" /> {t(label)}
                  <span className="ml-auto rounded bg-raised px-1.5 text-xs text-zinc-400">{list.filter((x) => x.status === status).length}</span>
                </div>
                <div className="space-y-2">
                  {items.length === 0 ? <div className="py-6 text-center text-xs text-zinc-600">{t("Nothing here")}</div>
                    : items.map((x) => <TaskCard key={x.id} t={x} onChange={tasks.reload} />)}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
