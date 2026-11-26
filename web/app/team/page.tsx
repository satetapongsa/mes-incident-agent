"use client";
import { useState } from "react";
import { Building2, Crown, Loader2, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { type Me, type Role, api, canDo, post, useApi, useMe } from "@/lib/api";
import { Badge, Card, Empty, ErrorBox, Loading, PageTitle } from "@/components/ui";
import { useT } from "@/lib/i18n";

interface Person { id: string; full_name: string; email: string; app_role: Role }
interface Dept {
  id: string; code: string; name: string; remedy_group: string | null; description: string | null; open_tasks: number;
  members: { dept_role: "member" | "lead"; user: Person }[];
}
interface User extends Person {
  is_active: boolean; created_at: string;
  departments: { dept_role: string; department: { code: string; name: string } }[];
}
const ROLES: Role[] = ["operator", "engineer", "supervisor", "admin"];

function DeptCard({ d, users, me, reload }: { d: Dept; users: User[]; me: Me | null; reload: () => void }) {
  const t = useT();
  const lead = d.members.some((m) => m.user.id === me?.id && m.dept_role === "lead");
  const manage = canDo(me, "supervisor") || lead;
  const [pick, setPick] = useState("");
  const [role, setRole] = useState<"member" | "lead">("member");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const inDept = new Set(d.members.map((m) => m.user.id));

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr(null);
    try {
      await fn();
      setPick("");
      reload();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={d.name} icon={Building2} right={<span className="flex gap-2"><Badge>{d.code}</Badge>{d.open_tasks > 0 && <Badge color="yellow">{t("{n} open tasks", { n: d.open_tasks })}</Badge>}</span>}>
      {d.description && <p className="mb-3 text-sm text-zinc-500">{d.description}</p>}
      {d.members.length === 0 ? <div className="text-sm text-zinc-600">{t("No members yet")}</div> : (
        <ul className="divide-y divide-line">
          {d.members.map((m) => (
            <li key={m.user.id} className="flex items-center gap-2 py-2 text-sm">
              {m.dept_role === "lead" && <Crown className="h-4 w-4 text-accent" />}
              <span className="text-zinc-100">{m.user.full_name || m.user.email}</span>
              <span className="text-xs text-zinc-500">{m.user.email}</span>
              <span className="ml-auto text-xs text-zinc-500">{t(m.dept_role)}</span>
              {manage && (
                <button className="btn-ghost h-7 w-7 px-0" disabled={busy} title={t("Remove from department")}
                        onClick={() => run(() => api(`departments/${d.id}/members?user_id=${m.user.id}`, { method: "DELETE" }))}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {manage && (
        <div className="mt-3 flex flex-wrap gap-2">
          <select className="input h-8 min-w-0 flex-1" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">{t("Add a person...")}</option>
            {users.filter((u) => u.is_active && !inDept.has(u.id)).map((u) => (
              <option key={u.id} value={u.id}>{u.full_name || u.email} ({u.email})</option>
            ))}
          </select>
          <select className="input h-8" value={role} onChange={(e) => setRole(e.target.value as "member" | "lead")}>
            <option value="member">{t("member")}</option><option value="lead">{t("lead")}</option>
          </select>
          <button className="btn h-8" disabled={!pick || busy}
                  onClick={() => run(() => post(`departments/${d.id}/members`, { user_id: pick, dept_role: role }))}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />} {t("Add")}
          </button>
        </div>
      )}
      {err && <div className="mt-2 text-xs text-rose-300">{err}</div>}
    </Card>
  );
}

function NewDept({ reload }: { reload: () => void }) {
  const t = useT();
  const [f, setF] = useState({ code: "", name: "", description: "" });
  const [err, setErr] = useState<string | null>(null);
  async function create() {
    setErr(null);
    try {
      await post("departments", f);
      setF({ code: "", name: "", description: "" });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  }
  return (
    <Card title="New department" icon={Plus}>
      <div className="flex flex-wrap gap-2">
        <input className="input h-8 w-28" placeholder={t("CODE")} maxLength={20} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        <input className="input h-8 min-w-0 flex-1" placeholder={t("Name")} maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="input h-8 min-w-0 flex-[2]" placeholder={t("What the department does")} maxLength={500} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        <button className="btn h-8" onClick={create} disabled={f.code.length < 2 || f.name.length < 2}><Plus className="h-4 w-4" /> {t("Create")}</button>
      </div>
      {err && <div className="mt-2 text-xs text-rose-300">{err}</div>}
    </Card>
  );
}

export default function Team() {
  const t = useT();
  const { me } = useMe();
  const depts = useApi<Dept[]>("departments");
  const users = useApi<User[]>("users");
  const admin = canDo(me, "admin");
  const [err, setErr] = useState<string | null>(null);
  const reload = () => { depts.reload(); users.reload(); };

  async function setUser(id: string, patch: Record<string, unknown>) {
    setErr(null);
    try {
      await post("users", { id, ...patch });
      reload();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  return (
    <>
      <PageTitle title="Team" icon={Users} sub="Departments receive the agent's tasks. Leads manage their members; admins manage roles." />
      {depts.error ? <ErrorBox error={depts.error} /> : !depts.data || !users.data ? <Loading /> : (
        <div className="space-y-6">
          {admin && <NewDept reload={reload} />}
          <div className="grid gap-4 lg:grid-cols-2">
            {depts.data.map((d) => <DeptCard key={d.id} d={d} users={users.data!} me={me} reload={reload} />)}
          </div>
          <Card title={t("People ({n})", { n: users.data.length })} icon={Users} pad={false}>
            {users.data.length === 0 ? <Empty text="Nobody signed up yet" /> : (
              <div className="overflow-auto">
                <table className="tbl">
                  <thead><tr><th>{t("Name")}</th><th>{t("Email")}</th><th>{t("Role")}</th><th>{t("Departments")}</th><th>{t("Status")}</th></tr></thead>
                  <tbody>
                    {users.data.map((u) => (
                      <tr key={u.id}>
                        <td className="text-zinc-100">{u.full_name || "-"}</td>
                        <td className="text-zinc-400">{u.email}</td>
                        <td>
                          {admin && u.id !== me?.id ? (
                            <select className="input h-8" value={u.app_role} onChange={(e) => setUser(u.id, { app_role: e.target.value })}>
                              {ROLES.map((r) => <option key={r} value={r}>{t(r)}</option>)}
                            </select>
                          ) : <span>{t(u.app_role)}</span>}
                        </td>
                        <td className="text-zinc-400">{u.departments.map((d) => `${d.department.code}${d.dept_role === "lead" ? ` (${t("lead")})` : ""}`).join(", ") || "-"}</td>
                        <td>
                          {admin && u.id !== me?.id ? (
                            <button className={u.is_active ? "btn h-8" : "btn-ok h-8"} onClick={() => setUser(u.id, { is_active: !u.is_active })}>
                              {u.is_active ? t("Disable") : t("Enable")}
                            </button>
                          ) : <Badge color={u.is_active ? "green" : "gray"}>{u.is_active ? t("active") : t("disabled")}</Badge>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          {err && <ErrorBox error={err} />}
        </div>
      )}
    </>
  );
}
