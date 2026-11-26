// Maps live MES data and open tickets onto machine parts. Only uses data a person can also see
// (interface status, heartbeat age, state, lots, tickets) - never the simulator's hidden fault field.
import type { MachineModel, Role } from "./parts";

export type Level = "alarm" | "warn";

export interface Reading { label: string; value: string; bad?: boolean }

export interface Fault {
  partId: string;
  level: Level;
  reason: string;                 // English with {vars}; translated with t()
  vars?: Record<string, string | number>;
  tickets: string[];              // open incident ids about this part
}

export interface EquipmentData {
  equipment_id: string;
  eq_type: string;
  state: string;
  current_recipe: string;
  interface_status: string;
  heartbeat_age_sec: number;
  running_lots: number;
  queued_lots: number;
  lots?: { lot_id: string; status: string; hold_code: string | null; hold_reason: string | null; recipe_required: string }[];
}

export interface OpenIncident { incident_id: string; summary: string; category_tier3: string | null; ci_name: string | null; status: string; priority: number }

// Ticket category -> part role it is about
const CATEGORY_ROLE: Record<string, Role> = {
  "SECS-GEM Timeout": "host_interface",
  "Heartbeat Stale": "agent_pc",
  "Recipe Mismatch": "recipe",
  "Lot Hold": "work_area",
  "Equipment Alarm": "primary",
  "Scanner Offline": "scanner",
};

const KEYWORDS: [RegExp, Role][] = [
  [/secs|gem|interface|s1f13|hsms|communication/i, "host_interface"],
  [/heartbeat|no data|not updating/i, "agent_pc"],
  [/recipe/i, "recipe"],
  [/hold|spc/i, "work_area"],
  [/scanner|barcode/i, "scanner"],
  [/alarm|wire break|temperature|down|e101/i, "primary"],
];

function roleOfTicket(i: OpenIncident): Role | null {
  if (i.category_tier3 && CATEGORY_ROLE[i.category_tier3]) return CATEGORY_ROLE[i.category_tier3];
  return KEYWORDS.find(([re]) => re.test(i.summary))?.[1] ?? null;
}

export function findFaults(model: MachineModel, eq: EquipmentData, tickets: OpenIncident[]): Fault[] {
  const byRole = (r: Role) => model.parts.find((p) => p.role === r)?.id;
  const out = new Map<string, Fault>();
  const add = (role: Role, level: Level, reason: string, vars?: Fault["vars"]) => {
    const id = byRole(role);
    if (!id) return;
    const cur = out.get(id);
    if (!cur) out.set(id, { partId: id, level, reason, vars, tickets: [] });
    else if (level === "alarm" && cur.level === "warn") out.set(id, { ...cur, level, reason, vars });
  };

  if (eq.interface_status === "Timeout") add("host_interface", "alarm", "SECS/GEM link timed out - lots cannot start");
  else if (eq.interface_status === "Offline") add("host_interface", "warn", "SECS/GEM link offline");

  if (eq.heartbeat_age_sec > 600) {
    add("agent_pc", "alarm", "No heartbeat for {m} min - MES data is stale", { m: Math.round(eq.heartbeat_age_sec / 60) });
  }
  if (eq.state === "Down") add("primary", "alarm", "Machine is down");
  else if (eq.state === "Engineering") add("primary", "warn", "Machine is in engineering mode");

  const lots = eq.lots ?? [];
  const mismatch = lots.find((l) => l.status !== "Completed" && l.status !== "Running" && l.recipe_required !== eq.current_recipe);
  if (mismatch) {
    add("recipe", "warn", "Recipe {have} is loaded, lot {lot} needs {need}",
        { have: eq.current_recipe, lot: mismatch.lot_id, need: mismatch.recipe_required });
  }
  const held = lots.filter((l) => l.status === "Hold");
  if (held.length) {
    add("work_area", "warn", "{n} lot(s) on hold here: {lots}", { n: held.length, lots: held.map((l) => `${l.lot_id} ${l.hold_code ?? ""}`).join(", ") });
  }

  // A ticket made from the 3D view names the part in its summary: match that first, then category / keywords.
  const sorted = [...model.parts].filter((p) => !p.shell).sort((a, b) => b.name.length - a.name.length);
  for (const i of tickets) {
    const text = i.summary.toLowerCase();
    const id = sorted.find((p) => text.includes(p.name.toLowerCase()))?.id ?? (() => {
      const role = roleOfTicket(i);
      return role ? byRole(role) : undefined;
    })();
    if (!id) continue;
    if (!out.has(id)) {
      out.set(id, { partId: id, level: i.priority <= 2 ? "alarm" : "warn", reason: "Open ticket: {s}",
                    vars: { s: i.summary.slice(0, 80) }, tickets: [] });
    }
    out.get(id)!.tickets.push(i.incident_id);
  }
  return [...out.values()];
}

/** The fault text in English, for ticket summaries (tickets stay in one language). */
export function reasonEn(f: Fault) {
  return f.reason.replace(/\{(\w+)\}/g, (_, k) => String(f.vars?.[k] ?? ""));
}

/** Live values shown in a part's info block. */
export function readings(role: Role, eq: EquipmentData): Reading[] {
  switch (role) {
    case "host_interface":
      return [{ label: "Interface", value: eq.interface_status, bad: eq.interface_status !== "Online" }];
    case "agent_pc":
      return [{ label: "Heartbeat age", value: `${eq.heartbeat_age_sec} s`, bad: eq.heartbeat_age_sec > 600 }];
    case "recipe": {
      const need = (eq.lots ?? []).find((l) => l.status !== "Completed")?.recipe_required;
      return [
        { label: "Loaded recipe", value: eq.current_recipe },
        ...(need ? [{ label: "Next lot needs", value: need, bad: need !== eq.current_recipe }] : []),
      ];
    }
    case "primary":
    case "tower":
      return [{ label: "State", value: eq.state, bad: eq.state === "Down" }];
    case "work_area":
      return [{ label: "Lots", value: `${eq.running_lots} / ${eq.queued_lots}` }];
    default:
      return [];
  }
}
