// Building blocks for the procedural machine models: types, shape helpers and the parts every tool has.
// Units are metres. y is up, the operator stands at +z. Keep this file free of three.js so pages can import it cheaply.
export type Vec3 = [number, number, number];

export type Shape =
  | { kind: "box"; size: Vec3; pos?: Vec3; rot?: Vec3 }
  | { kind: "cyl"; r: number; rTop?: number; h: number; pos?: Vec3; rot?: Vec3; seg?: number }
  | { kind: "torus"; r: number; tube: number; pos?: Vec3; rot?: Vec3 }
  | { kind: "sphere"; r: number; pos?: Vec3 };

/** Which MES signal a part is responsible for: used to map live faults onto the model. */
export type Role = "host_interface" | "agent_pc" | "recipe" | "primary" | "work_area" | "scanner" | "tower" | "hmi" | "frame" | "none";

export interface Part {
  id: string;
  name: string;        // English; translated with t()
  system: string;      // subsystem group shown in the info block
  fn: string;          // what it does, one sentence
  role: Role;
  pos: Vec3;           // part origin
  rot?: Vec3;          // part rotation (all shapes turn together)
  explode: Vec3;       // where it moves in the anatomy (exploded) view
  shell?: boolean;     // outer cover: faded in x-ray mode
  shapes: Shape[];
}

export interface MachineModel {
  type: string;
  title: string;
  category: string;    // process stage, for grouping
  parts: Part[];
}

export const X = Math.PI / 2;

// ---- shape helpers ---------------------------------------------------------------------------------------------
export const box = (size: Vec3, pos?: Vec3, rot?: Vec3): Shape => ({ kind: "box", size, pos, rot });
export const cyl = (r: number, h: number, pos?: Vec3, o: { rTop?: number; rot?: Vec3; seg?: number } = {}): Shape =>
  ({ kind: "cyl", r, h, pos, ...o });
export const ring = (r: number, tube: number, pos?: Vec3, rot?: Vec3): Shape => ({ kind: "torus", r, tube, pos, rot });
export const ball = (r: number, pos?: Vec3): Shape => ({ kind: "sphere", r, pos });

type Axis = "x" | "y" | "z";
/** Rotation that turns a cylinder (built along y) to lie along an axis. */
export const along = (a: Axis): Vec3 => (a === "x" ? [0, 0, X] : a === "z" ? [X, 0, 0] : [0, 0, 0]);

/** Evenly spaced numbers from a to b (n values). */
export const spread = (a: number, b: number, n: number) =>
  n === 1 ? [(a + b) / 2] : Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

/** Hex bolt heads on a face. face: the axis the bolt points along. */
export function bolts(points: [number, number, number][], face: Axis = "y", r = 0.008): Shape[] {
  return points.map((p) => cyl(r, 0.01, p, { rot: along(face), seg: 6 }));
}

/** Corner bolts of a rectangle (w x d) lying flat at height y. */
export function cornerBolts(w: number, d: number, y: number, inset = 0.04, r = 0.008): Shape[] {
  const x = w / 2 - inset, z = d / 2 - inset;
  return bolts([[-x, y, -z], [x, y, -z], [-x, y, z], [x, y, z]], "y", r);
}

/** Horizontal vent slats on a face (face "z": front/back, "x": sides). pos = centre of the bottom slat. */
export function vents(n: number, w: number, gap: number, pos: Vec3, face: "x" | "z" = "z"): Shape[] {
  return Array.from({ length: n }, (_, i) =>
    box(face === "z" ? [w, 0.008, 0.008] : [0.008, 0.008, w], [pos[0], pos[1] + i * gap, pos[2]]));
}

/** Pipe or cable through points; each step may change only one axis. Elbows get a small ball. */
export function pipe(points: Vec3[], r: number): Shape[] {
  const out: Shape[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    const k = a[0] !== b[0] ? 0 : a[1] !== b[1] ? 1 : 2;
    const len = Math.abs(b[k] - a[k]);
    if (len < 1e-6) continue;
    const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    out.push(cyl(r, len, mid, { rot: along((["x", "y", "z"] as Axis[])[k]), seg: 10 }));
    if (i > 0) out.push(ball(r * 1.3, a));
  }
  return out;
}

/** Linear guide rail with carriage blocks (offsets along the rail). */
export function rail(len: number, pos: Vec3, axis: "x" | "z", blocks: number[] = []): Shape[] {
  const r: Shape[] = [box(axis === "x" ? [len, 0.02, 0.025] : [0.025, 0.02, len], pos)];
  for (const o of blocks) {
    const p: Vec3 = axis === "x" ? [pos[0] + o, pos[1] + 0.02, pos[2]] : [pos[0], pos[1] + 0.02, pos[2] + o];
    r.push(box(axis === "x" ? [0.07, 0.03, 0.05] : [0.05, 0.03, 0.07], p));
  }
  return r;
}

/** Servo motor: round body, square flange and a connector, lying along an axis. */
export function motor(pos: Vec3, axis: Axis, r = 0.035, len = 0.11): Shape[] {
  const d = (k: number) => (axis === "x" ? [pos[0] + k, pos[1], pos[2]] : axis === "y" ? [pos[0], pos[1] + k, pos[2]] : [pos[0], pos[1], pos[2] + k]) as Vec3;
  const sq = r * 2.2;
  return [
    cyl(r, len, pos, { rot: along(axis), seg: 20 }),
    box(axis === "x" ? [0.015, sq, sq] : axis === "y" ? [sq, 0.015, sq] : [sq, sq, 0.015], d(-len / 2)),
    box([0.025, 0.025, 0.025], [d(len * 0.2)[0], d(len * 0.2)[1] + (axis === "y" ? 0 : r), d(len * 0.2)[2] + (axis === "y" ? r : 0)]),
  ];
}

/** Round fan: guard ring and hub, facing along an axis. */
export function fan(r: number, pos: Vec3, face: Axis = "z"): Shape[] {
  const rot: Vec3 = face === "z" ? [0, 0, 0] : face === "x" ? [0, X, 0] : [X, 0, 0];
  return [ring(r, 0.006, pos, rot), ring(r * 0.55, 0.004, pos, rot), cyl(r * 0.25, 0.02, pos, { rot: along(face), seg: 16 })];
}

/** Door outline with a handle on a front (+z) face. pos = door centre on the face. */
export function door(w: number, h: number, pos: Vec3, handleRight = true): Shape[] {
  const [x, y, z] = pos, t = 0.012;
  return [
    box([w, t, t], [x, y + h / 2, z]),
    box([w, t, t], [x, y - h / 2, z]),
    box([t, h, t], [x - w / 2, y, z]),
    box([t, h, t], [x + w / 2, y, z]),
    box([0.018, 0.12, 0.025], [x + (handleRight ? w / 2 - 0.05 : -w / 2 + 0.05), y, z + 0.012]),
  ];
}

/** Open tank on legs: body, top rim and a liquid line. pos = bottom centre. */
export function tank(len: number, d: number, h: number, pos: Vec3): Shape[] {
  const [x, y, z] = pos;
  return [
    box([len, h, d], [x, y + h / 2, z]),
    box([len + 0.04, 0.03, d + 0.04], [x, y + h + 0.015, z]),
    box([len - 0.04, 0.005, d - 0.04], [x, y + h * 0.82, z]),
  ];
}

// ---- parts every tool has ----------------------------------------------------------------------------------------
export interface Layout {
  w: number;                 // base frame width (x)
  d: number;                 // base frame depth (z)
  h: number;                 // base frame height: the process sits on top of it
  base?: Shape[];            // replaces the standard base frame shapes (tall cabinets, stockers)
  cab?: { x?: number; z?: number; h?: number; out?: Vec3 };  // controller cabinet; out = direction it moves in anatomy view
  tower: Vec3;
  hmi: Vec3;
  hmiRot?: Vec3;
  hmiStand?: boolean;        // big machines: the touch screen stands on its own pedestal
  scanner: Vec3;
  estop: Vec3;               // emergency stop on a front face
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];

function baseFrame(w: number, d: number, h: number): Shape[] {
  const doors = Math.max(1, Math.round(w / 0.75));
  const dw = (w - 0.08) / doors;
  const feetX = spread(-w / 2 + 0.08, w / 2 - 0.08, Math.max(2, Math.ceil(w / 1.2) + 1));
  return [
    box([w, h, d], [0, h / 2, 0]),
    box([w + 0.04, 0.04, d + 0.04], [0, h + 0.02, 0]),
    box([w - 0.06, 0.07, 0.02], [0, 0.035, d / 2 - 0.004]),                      // kick plate
    ...Array.from({ length: doors }, (_, i) => door(dw - 0.04, h - 0.2, [-w / 2 + 0.04 + dw * (i + 0.5), h / 2 + 0.04, d / 2 + 0.006], i % 2 === 0)).flat(),
    ...vents(6, d * 0.45, 0.03, [-w / 2 - 0.004, h * 0.3, 0], "x"),
    ...vents(6, d * 0.45, 0.03, [w / 2 + 0.004, h * 0.3, 0], "x"),
    ...cornerBolts(w + 0.04, d + 0.04, h + 0.045),
    ...feetX.flatMap((x) => [-d / 2 + 0.08, d / 2 - 0.08].flatMap((z) => [
      cyl(0.03, 0.06, [x, -0.03, z], { seg: 6 }),
      cyl(0.05, 0.012, [x, -0.056, z], { seg: 20 }),
    ])),
  ];
}

/** Controller cabinet: body, roof, door with handle, vents, cable glands, name plate. Door on the +z (or -z) face. */
function cabinetShapes(cs: Vec3, ch: number, face: 1 | -1): Shape[] {
  const z = (face * cs[2]) / 2 + face * 0.006;
  const flip = (s: Shape): Shape => (s.pos ? { ...s, pos: [s.pos[0], s.pos[1], face < 0 ? -s.pos[2] : s.pos[2]] } : s);
  const dw = cs[0] - 0.1;
  return [
    box(cs, [0, ch / 2, 0]),
    box([cs[0] + 0.02, 0.03, cs[2] + 0.02], [0, ch + 0.015, 0]),
    ...door(dw, ch - 0.25, [0, ch / 2 + 0.05, Math.abs(z)]).map(flip),
    ...vents(5, dw * 0.6, 0.025, [0, 0.12, Math.abs(z)], "z").map(flip),
    box([0.12, 0.05, 0.005], [0, ch - 0.1, face * (cs[2] / 2 + 0.01)]),
    ...[-0.12, 0, 0.12].map((x) => cyl(0.018, 0.04, [x * (cs[0] / 0.75), ch + 0.05, 0], { seg: 12 })),
  ];
}

/** Frame, controller cabinet with host interface / equipment PC / recipe memory, tower light, HMI, scanner, E-stop. */
export function common(L: Layout): Part[] {
  const ch = L.cab?.h ?? 1.45;
  const cabPos: Vec3 = [L.cab?.x ?? L.w / 2 + 0.25, 0, L.cab?.z ?? -0.15];
  const out = L.cab?.out ?? [1, 0, 0];
  const side: Vec3 = [-out[2], 0, out[0]];                                         // across the cabinet front
  const inCab = (y: number, k: number): Vec3 => add(add(cabPos, [0, y, 0]), mul(side, 0.2 + k));
  const exCab = (dy: number, k: number): Vec3 => add(add(mul(out, 0.95), [0, dy, 0]), mul(side, k));
  const cs: Vec3 = out[0] !== 0 ? [0.45, ch, 0.75] : [0.75, ch, 0.45];
  const hmiY = L.hmi[1];

  return [
    {
      id: "frame", name: "Machine frame and covers", system: "Structure", role: "frame", shell: true,
      fn: "Welded base frame with safety covers. Carries all modules and keeps vibration away from the process.",
      pos: [0, 0, 0], explode: [0, -0.25, 0],
      shapes: L.base ?? baseFrame(L.w, L.d, L.h),
    },
    {
      id: "cabinet", name: "Controller cabinet", system: "Control", role: "none", shell: true,
      fn: "Houses the equipment controller, the host interface and the equipment PC.",
      pos: cabPos, explode: mul(out, 0.45),
      shapes: cabinetShapes(cs, ch, out[0] !== 0 ? 1 : out[2] < 0 ? -1 : 1),
    },
    {
      id: "host_if", name: "SECS/GEM host interface module", system: "Control", role: "host_interface",
      fn: "HSMS / SECS-II link between the machine and the MES host. Lots can only start when this link is online.",
      pos: inCab(1.1, 0), explode: exCab(0.35, 0.35),
      shapes: [
        box([0.3, 0.16, 0.22]),
        ...[-0.09, -0.03, 0.03, 0.09].map((x) => box([0.035, 0.03, 0.04], [x, 0.02, 0.12])),
        ...[-0.09, -0.03].map((x) => ball(0.008, [x, -0.04, 0.115])),
        box([0.32, 0.02, 0.03], [0, -0.09, -0.09]),                                    // DIN rail
        cyl(0.012, 0.25, [0.12, 0.2, 0]),
        cyl(0.006, 0.05, [0.12, 0.35, 0], { rTop: 0.002 }),
      ],
    },
    {
      id: "agent_pc", name: "Equipment PC (MES agent)", system: "Control", role: "agent_pc",
      fn: "Industrial PC running the equipment agent. Sends a heartbeat to the MES every 30 seconds.",
      pos: inCab(0.72, 0), explode: exCab(0.05, 0.45),
      shapes: [
        box([0.32, 0.26, 0.4]),
        ...fan(0.06, [0, 0, 0.205], "z"),
        ...spread(-0.13, 0.13, 7).map((x) => box([0.012, 0.04, 0.36], [x, 0.15, 0])),   // heat sink fins
        ...[0.09, 0.12].map((x) => box([0.018, 0.008, 0.01], [x, -0.08, 0.205])),        // USB
        ball(0.008, [-0.12, 0.1, 0.205]),
      ],
    },
    {
      id: "recipe_mgr", name: "Recipe manager (controller memory)", system: "Control", role: "recipe",
      fn: "Holds the process recipe that is loaded on the tool. It must match the recipe the lot requires.",
      pos: inCab(0.38, 0), explode: exCab(-0.25, 0.4),
      shapes: [
        box([0.3, 0.14, 0.3]),
        ...[-0.09, -0.03, 0.03, 0.09].map((x) => box([0.02, 0.1, 0.24], [x, 0.12, 0])),
        box([0.1, 0.03, 0.005], [-0.07, 0, 0.152]),
      ],
    },
    {
      id: "tower", name: "Signal tower (andon light)", system: "Operator interface", role: "tower",
      fn: "Shows the machine state to the shop floor: red stopped, amber attention, green running.",
      pos: L.tower, explode: [-0.2, 0.55, -0.2],
      shapes: [
        cyl(0.015, 0.35, [0, 0.175, 0]),
        cyl(0.05, 0.07, [0, 0.39, 0]),       // green  (shapes 1..3 are the lamps)
        cyl(0.05, 0.07, [0, 0.465, 0]),      // amber
        cyl(0.05, 0.07, [0, 0.54, 0]),       // red
        cyl(0.045, 0.04, [0, 0.6, 0], { rTop: 0.03 }),                                  // buzzer
        box([0.09, 0.015, 0.09], [0, 0.008, 0]),
      ],
    },
    {
      id: "hmi", name: "Operator touch screen (HMI)", system: "Operator interface", role: "hmi",
      fn: "Where the operator tracks lots in and out and sees alarms.",
      pos: L.hmi, rot: L.hmiRot ?? [-0.35, -0.3, 0], explode: [0.25, 0.25, 0.45],
      shapes: [
        box([0.42, 0.28, 0.03]),
        box([0.36, 0.2, 0.006], [0, 0.02, 0.017]),
        ...[-0.12, -0.04, 0.04, 0.12].map((x) => box([0.05, 0.02, 0.01], [x, -0.11, 0.018])),
        box([0.08, 0.06, 0.05], [0, 0, -0.04]),
        ...(L.hmiStand ? [cyl(0.03, hmiY - 0.05, [0, -hmiY / 2 - 0.02, -0.06]), cyl(0.18, 0.03, [0, -hmiY + 0.015, -0.06])] : [cyl(0.015, 0.3, [0, -0.2, -0.05])]),
      ],
    },
    {
      id: "scanner", name: "Barcode scanner", system: "Material handling", role: "scanner",
      fn: "Reads the lot label so the right lot is tracked in.",
      pos: L.scanner, explode: [-0.35, 0.2, 0.45],
      shapes: [
        box([0.08, 0.06, 0.14], [0, 0, 0], [0.4, 0, 0]),
        box([0.07, 0.05, 0.02], [0, 0.03, 0.07], [0.4, 0, 0]),
        box([0.03, 0.08, 0.03], [0, -0.06, -0.03], [0.3, 0, 0]),
        box([0.12, 0.03, 0.1], [0, -0.11, 0]),                                          // cradle
        ...pipe([[0, -0.11, -0.05], [0, -0.11, -0.12], [0, -0.25, -0.12]], 0.005),
      ],
    },
    {
      id: "estop", name: "Emergency stop button", system: "Safety", role: "none",
      fn: "Red mushroom button that cuts motion power at once. Must be reset before the tool can run again.",
      pos: L.estop, explode: [0, 0, 0.35],
      shapes: [box([0.08, 0.08, 0.02]), cyl(0.022, 0.025, [0, 0, 0.022], { rot: along("z") }), cyl(0.03, 0.012, [0, 0, 0.04], { rot: along("z") })],
    },
  ];
}

/** Rough bounding box of the model (rotations treated as worst case), with parts spread by explode factor e. */
export function bounds(parts: Part[], e = 0): { min: Vec3; max: Vec3 } {
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const o = add(p.pos, mul(p.explode, e));
    for (const s of p.shapes) {
      const rotated = ("rot" in s && s.rot) || p.rot;
      let half: Vec3;
      if (s.kind === "box") half = mul(s.size, 0.5);
      else if (s.kind === "cyl") { const r = Math.max(s.r, s.rTop ?? 0); half = [r, s.h / 2, r]; }
      else if (s.kind === "torus") half = [s.r + s.tube, s.r + s.tube, s.r + s.tube];
      else half = [s.r, s.r, s.r];
      if (rotated) { const m = Math.max(...half); half = [m, m, m]; }
      const c = add(o, s.pos ?? [0, 0, 0]);
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], c[k] - half[k]);
        max[k] = Math.max(max[k], c[k] + half[k]);
      }
    }
  }
  return { min, max };
}
