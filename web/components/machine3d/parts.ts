// Procedural machine models: every machine type is a list of named parts built from simple solids.
// Units are metres (a machine is about 1.6 x 1.5 x 1.2). y is up; the operator stands at +z.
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
  explode: Vec3;       // where it moves in the anatomy (exploded) view
  shell?: boolean;     // outer cover: faded in x-ray mode
  shapes: Shape[];
}

export interface MachineModel {
  type: string;
  title: string;
  parts: Part[];
}

const X = Math.PI / 2;

/** Parts every tool has: frame, controller cabinet with interface / PC / recipe, tower light, HMI, scanner. */
function common(): Part[] {
  return [
    {
      id: "frame", name: "Machine frame and covers", system: "Structure", role: "frame", shell: true,
      fn: "Welded base frame with safety covers. Carries all modules and keeps vibration away from the process.",
      pos: [0, 0, 0], explode: [0, -0.25, 0],
      shapes: [
        { kind: "box", size: [1.6, 0.75, 1.1], pos: [0, 0.375, 0] },
        { kind: "box", size: [1.64, 0.04, 1.14], pos: [0, 0.77, 0] },
        ...([[-0.75, -0.5], [0.75, -0.5], [-0.75, 0.5], [0.75, 0.5]] as [number, number][]).map(
          ([x, z]) => ({ kind: "cyl", r: 0.035, h: 0.06, pos: [x, -0.03, z] }) as Shape),
      ],
    },
    {
      id: "cabinet", name: "Controller cabinet", system: "Control", role: "none", shell: true,
      fn: "Houses the equipment controller, the host interface and the equipment PC.",
      pos: [1.05, 0, -0.15], explode: [0.45, 0, 0],
      shapes: [{ kind: "box", size: [0.45, 1.45, 0.75], pos: [0, 0.725, 0] }],
    },
    {
      id: "host_if", name: "SECS/GEM host interface module", system: "Control", role: "host_interface",
      fn: "HSMS / SECS-II link between the machine and the MES host. Lots can only start when this link is online.",
      pos: [1.05, 1.1, 0.05], explode: [0.95, 0.35, 0.35],
      shapes: [
        { kind: "box", size: [0.3, 0.16, 0.22] },
        ...[-0.09, -0.03, 0.03, 0.09].map((x) => ({ kind: "box", size: [0.035, 0.03, 0.04], pos: [x, 0.02, 0.12] }) as Shape),
        { kind: "cyl", r: 0.012, h: 0.25, pos: [0.12, 0.2, 0] },
      ],
    },
    {
      id: "agent_pc", name: "Equipment PC (MES agent)", system: "Control", role: "agent_pc",
      fn: "Industrial PC running the equipment agent. Sends a heartbeat to the MES every 30 seconds.",
      pos: [1.05, 0.72, 0.05], explode: [0.95, 0.05, 0.45],
      shapes: [
        { kind: "box", size: [0.32, 0.26, 0.4] },
        { kind: "cyl", r: 0.06, h: 0.02, pos: [0, 0, 0.21], rot: [X, 0, 0] },
      ],
    },
    {
      id: "recipe_mgr", name: "Recipe manager (controller memory)", system: "Control", role: "recipe",
      fn: "Holds the process recipe that is loaded on the tool. It must match the recipe the lot requires.",
      pos: [1.05, 0.38, 0.05], explode: [0.95, -0.25, 0.4],
      shapes: [
        { kind: "box", size: [0.3, 0.14, 0.3] },
        ...[-0.08, 0, 0.08].map((x) => ({ kind: "box", size: [0.02, 0.1, 0.24], pos: [x, 0.12, 0] }) as Shape),
      ],
    },
    {
      id: "tower", name: "Signal tower (andon light)", system: "Operator interface", role: "tower",
      fn: "Shows the machine state to the shop floor: red stopped, amber attention, green running.",
      pos: [-0.7, 0.79, -0.45], explode: [-0.2, 0.55, -0.2],
      shapes: [
        { kind: "cyl", r: 0.015, h: 0.35, pos: [0, 0.175, 0] },
        { kind: "cyl", r: 0.05, h: 0.07, pos: [0, 0.39, 0] },
        { kind: "cyl", r: 0.05, h: 0.07, pos: [0, 0.465, 0] },
        { kind: "cyl", r: 0.05, h: 0.07, pos: [0, 0.54, 0] },
      ],
    },
    {
      id: "hmi", name: "Operator touch screen (HMI)", system: "Operator interface", role: "hmi",
      fn: "Where the operator tracks lots in and out and sees alarms.",
      pos: [0.6, 1.05, 0.6], explode: [0.25, 0.25, 0.45],
      shapes: [
        { kind: "box", size: [0.42, 0.28, 0.03], rot: [-0.35, -0.3, 0] },
        { kind: "cyl", r: 0.015, h: 0.3, pos: [0, -0.2, -0.05] },
      ],
    },
    {
      id: "scanner", name: "Barcode scanner", system: "Material handling", role: "scanner",
      fn: "Reads the lot label so the right lot is tracked in.",
      pos: [-0.55, 0.9, 0.55], explode: [-0.35, 0.2, 0.45],
      shapes: [
        { kind: "box", size: [0.08, 0.06, 0.14], rot: [0.4, 0, 0] },
        { kind: "cyl", r: 0.01, h: 0.12, pos: [0, -0.09, 0] },
      ],
    },
  ];
}

const WIRE_BONDER: Part[] = [
  {
    id: "xy_table", name: "XY table", system: "Motion", role: "none",
    fn: "Linear-motor table that moves the bond head over every pad with micrometre accuracy.",
    pos: [0, 0.82, -0.05], explode: [0, 0.15, -0.35],
    shapes: [
      { kind: "box", size: [0.9, 0.05, 0.6] },
      { kind: "box", size: [0.8, 0.04, 0.05], pos: [0, 0.045, -0.2] },
      { kind: "box", size: [0.8, 0.04, 0.05], pos: [0, 0.045, 0.2] },
      { kind: "box", size: [0.45, 0.05, 0.45], pos: [0, 0.09, 0] },
    ],
  },
  {
    id: "bond_head", name: "Bond head", system: "Process", role: "primary",
    fn: "Moves the capillary down to the pad and applies bond force. Most machine-stop alarms come from here.",
    pos: [0, 1.15, -0.05], explode: [0, 0.55, -0.15],
    shapes: [
      { kind: "box", size: [0.26, 0.22, 0.3] },
      { kind: "box", size: [0.08, 0.32, 0.08], pos: [0, -0.2, 0.1] },
    ],
  },
  {
    id: "transducer", name: "Ultrasonic transducer", system: "Process", role: "none",
    fn: "Turns electrical power into 120 kHz vibration that welds the wire to the pad.",
    pos: [0, 0.98, 0.18], explode: [0, 0.4, 0.35],
    shapes: [{ kind: "cyl", r: 0.025, rTop: 0.012, h: 0.3, rot: [X, 0, 0] }],
  },
  {
    id: "capillary", name: "Capillary and wire clamp", system: "Process", role: "none",
    fn: "Ceramic tip the gold or copper wire runs through. Worn capillaries cause wire breaks.",
    pos: [0, 0.92, 0.33], explode: [0, 0.3, 0.6],
    shapes: [{ kind: "cyl", r: 0.002, rTop: 0.012, h: 0.08 }, { kind: "box", size: [0.04, 0.02, 0.03], pos: [0, 0.06, 0] }],
  },
  {
    id: "wire_spool", name: "Wire spool", system: "Material handling", role: "none",
    fn: "Holds the bonding wire (25 um gold or copper) and feeds it to the capillary.",
    pos: [-0.25, 1.38, -0.15], explode: [-0.35, 0.55, -0.25],
    shapes: [{ kind: "cyl", r: 0.06, h: 0.06, rot: [0, 0, X] }, { kind: "torus", r: 0.06, tube: 0.012, rot: [0, X, 0] }],
  },
  {
    id: "camera", name: "Vision camera (PRS)", system: "Vision", role: "none",
    fn: "Finds the pads and leads before every bond (pattern recognition).",
    pos: [0.2, 1.12, 0.12], explode: [0.35, 0.45, 0.25],
    shapes: [{ kind: "cyl", r: 0.035, h: 0.18 }, { kind: "box", size: [0.08, 0.08, 0.08], pos: [0, 0.12, 0] }],
  },
  {
    id: "heater", name: "Heater block and work holder", system: "Process", role: "work_area",
    fn: "Clamps the lead frame and heats it to about 200 C during bonding. The lot being processed sits here.",
    pos: [0, 0.83, 0.33], explode: [0, 0.05, 0.75],
    shapes: [
      { kind: "box", size: [0.9, 0.04, 0.16] },
      ...[-0.3, -0.15, 0, 0.15, 0.3].map((x) => ({ kind: "box", size: [0.1, 0.012, 0.1], pos: [x, 0.026, 0] }) as Shape),
    ],
  },
  {
    id: "magazines", name: "Input / output magazines", system: "Material handling", role: "none",
    fn: "Elevators that feed lead-frame strips in and stack bonded strips out.",
    pos: [0, 0.98, 0.33], explode: [0, 0.15, 0.95],
    shapes: [
      { kind: "box", size: [0.14, 0.32, 0.18], pos: [-0.62, 0, 0] },
      { kind: "box", size: [0.14, 0.32, 0.18], pos: [0.62, 0, 0] },
    ],
  },
];

const DIE_ATTACH: Part[] = [
  {
    id: "wafer_table", name: "Wafer table and ejector", system: "Material handling", role: "work_area",
    fn: "Holds the sawn wafer; ejector needles push each die up so the head can pick it.",
    pos: [-0.3, 0.86, -0.05], explode: [-0.35, 0.15, -0.3],
    shapes: [
      { kind: "cyl", r: 0.26, h: 0.04, seg: 48 },
      { kind: "torus", r: 0.24, tube: 0.012, pos: [0, 0.025, 0], rot: [X, 0, 0] },
      { kind: "cyl", r: 0.03, h: 0.12, pos: [0, -0.08, 0] },
    ],
  },
  {
    id: "gantry", name: "Pick-and-place gantry", system: "Motion", role: "none",
    fn: "Beam that carries the bond head from the wafer to the lead frame.",
    pos: [0, 1.3, -0.05], explode: [0, 0.5, -0.35],
    shapes: [
      { kind: "box", size: [1.2, 0.08, 0.1] },
      { kind: "box", size: [0.06, 0.5, 0.06], pos: [-0.57, -0.25, 0] },
      { kind: "box", size: [0.06, 0.5, 0.06], pos: [0.57, -0.25, 0] },
    ],
  },
  {
    id: "pick_head", name: "Bond head and collet", system: "Process", role: "primary",
    fn: "Picks the die with a vacuum collet and places it on the epoxy with controlled force.",
    pos: [0, 1.1, 0], explode: [0, 0.4, 0.2],
    shapes: [{ kind: "box", size: [0.14, 0.24, 0.14] }, { kind: "cyl", r: 0.02, rTop: 0.008, h: 0.12, pos: [0, -0.18, 0] }],
  },
  {
    id: "dispenser", name: "Epoxy dispenser", system: "Process", role: "none",
    fn: "Syringe that writes the die-attach epoxy pattern before the die is placed.",
    pos: [0.3, 1.05, 0.15], explode: [0.35, 0.35, 0.35],
    shapes: [{ kind: "cyl", r: 0.035, h: 0.22 }, { kind: "cyl", r: 0.008, rTop: 0.003, h: 0.06, pos: [0, -0.14, 0] }],
  },
  {
    id: "bond_stage", name: "Bond stage and lead-frame track", system: "Material handling", role: "none",
    fn: "Indexes the lead frame under the head and heats it for epoxy cure.",
    pos: [0.3, 0.82, 0.25], explode: [0.25, 0.05, 0.7],
    shapes: [{ kind: "box", size: [0.9, 0.04, 0.16] }, { kind: "box", size: [0.9, 0.02, 0.03], pos: [0, 0.03, -0.07] }],
  },
  {
    id: "camera", name: "Vision camera (PRS)", system: "Vision", role: "none",
    fn: "Checks die position and rotation before pick and after place.",
    pos: [-0.3, 1.2, 0.15], explode: [-0.4, 0.45, 0.3],
    shapes: [{ kind: "cyl", r: 0.035, h: 0.16 }],
  },
];

const MOLD_PRESS: Part[] = [
  {
    id: "bottom_platen", name: "Bottom platen", system: "Press", role: "none",
    fn: "Fixed lower plate that holds the bottom mold half.",
    pos: [0, 0.82, 0], explode: [0, -0.05, 0.3],
    shapes: [{ kind: "box", size: [1.0, 0.1, 0.8] }],
  },
  {
    id: "mold_chase", name: "Mold chase and cavities", system: "Process", role: "work_area",
    fn: "Heated mold (about 175 C) where the epoxy compound encapsulates the lead frames.",
    pos: [0, 0.93, 0], explode: [0, 0.3, 0.55],
    shapes: [
      { kind: "box", size: [0.8, 0.1, 0.6] },
      ...[-0.25, 0, 0.25].map((x) => ({ kind: "box", size: [0.18, 0.02, 0.45], pos: [x, 0.06, 0] }) as Shape),
    ],
  },
  {
    id: "top_platen", name: "Top platen (moving)", system: "Press", role: "primary",
    fn: "Moving plate that closes the mold with up to 100 tons. Temperature and pressure alarms come from here.",
    pos: [0, 1.2, 0], explode: [0, 0.65, 0],
    shapes: [{ kind: "box", size: [1.0, 0.12, 0.8] }],
  },
  {
    id: "tie_bars", name: "Tie bars", system: "Press", role: "none",
    fn: "Four steel columns that guide the moving platen and take the clamp force.",
    pos: [0, 0.82, 0], explode: [0, 0.3, -0.45],
    shapes: ([[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]] as [number, number][]).map(
      ([x, z]) => ({ kind: "cyl", r: 0.035, h: 0.7, pos: [x, 0.35, z] }) as Shape),
  },
  {
    id: "plunger", name: "Transfer plunger", system: "Process", role: "none",
    fn: "Pushes melted compound from the pot into the cavities.",
    pos: [0, 1.45, 0], explode: [0, 0.95, 0.15],
    shapes: [{ kind: "cyl", r: 0.06, h: 0.25 }, { kind: "cyl", r: 0.02, h: 0.15, pos: [0, -0.18, 0] }],
  },
  {
    id: "hydraulics", name: "Hydraulic unit", system: "Press", role: "none",
    fn: "Pump and valves that drive the clamp and the transfer plunger.",
    pos: [-0.55, 0.35, 0.2], explode: [-0.5, -0.1, 0.4],
    shapes: [{ kind: "box", size: [0.35, 0.3, 0.4] }, { kind: "cyl", r: 0.07, h: 0.3, pos: [0, 0.3, 0] }],
  },
];

const FINAL_TESTER: Part[] = [
  {
    id: "handler", name: "Test handler", system: "Material handling", role: "work_area",
    fn: "Picks packaged units from trays, puts them in the test sockets and sorts them by result.",
    pos: [-0.2, 0.95, 0.05], explode: [-0.3, 0.2, 0.4],
    shapes: [
      { kind: "box", size: [0.9, 0.3, 0.7] },
      ...[-0.25, 0, 0.25].map((x) => ({ kind: "box", size: [0.18, 0.03, 0.24], pos: [x, 0.17, 0.12] }) as Shape),
    ],
  },
  {
    id: "load_board", name: "Load board and sockets", system: "Test", role: "none",
    fn: "Contact sockets that connect each unit to the tester. Worn sockets cause false failures.",
    pos: [-0.2, 1.13, -0.15], explode: [-0.2, 0.45, -0.1],
    shapes: [
      { kind: "box", size: [0.45, 0.025, 0.3] },
      ...[-0.12, 0, 0.12].flatMap((x) => [-0.06, 0.06].map((z) => ({ kind: "box", size: [0.06, 0.03, 0.06], pos: [x, 0.025, z] }) as Shape)),
    ],
  },
  {
    id: "test_head", name: "Test head", system: "Test", role: "primary",
    fn: "Pin electronics that drive and measure every pin of the device under test.",
    pos: [-0.2, 1.35, -0.15], explode: [-0.2, 0.85, -0.25],
    shapes: [{ kind: "box", size: [0.5, 0.25, 0.4] }, { kind: "cyl", r: 0.05, h: 0.25, pos: [0.3, 0, 0], rot: [0, 0, X] }],
  },
  {
    id: "manipulator", name: "Test head manipulator", system: "Test", role: "none",
    fn: "Arm that docks the heavy test head onto the handler.",
    pos: [0.3, 0.8, -0.35], explode: [0.35, 0.2, -0.45],
    shapes: [{ kind: "box", size: [0.1, 0.65, 0.1], pos: [0, 0.32, 0] }, { kind: "box", size: [0.4, 0.08, 0.08], pos: [-0.2, 0.62, 0] }],
  },
  {
    id: "cooling", name: "Cooling fans", system: "Test", role: "none",
    fn: "Keep the test head electronics at a stable temperature.",
    pos: [-0.2, 1.5, -0.15], explode: [-0.2, 1.15, -0.25],
    shapes: [-0.15, 0, 0.15].map((x) => ({ kind: "cyl", r: 0.05, h: 0.03, pos: [x, 0, 0] }) as Shape),
  },
];

const WAFER_PROBER: Part[] = [
  {
    id: "chuck", name: "Wafer chuck and XYZ stage", system: "Motion", role: "work_area",
    fn: "Vacuum chuck that holds the wafer and steps it die by die under the probe card.",
    pos: [0, 0.85, 0], explode: [0, 0.05, 0.4],
    shapes: [{ kind: "box", size: [0.6, 0.06, 0.6] }, { kind: "cyl", r: 0.2, h: 0.04, pos: [0, 0.06, 0], seg: 48 }],
  },
  {
    id: "probe_card", name: "Probe card", system: "Test", role: "primary",
    fn: "Needles that touch every pad of the die. Needle wear and contamination cause most stops.",
    pos: [0, 1.1, 0], explode: [0, 0.45, 0.1],
    shapes: [{ kind: "cyl", r: 0.22, h: 0.02, seg: 48 }, { kind: "torus", r: 0.12, tube: 0.01, rot: [X, 0, 0] }],
  },
  {
    id: "test_head", name: "Test head (docked)", system: "Test", role: "none",
    fn: "Tester electronics docked on top of the prober.",
    pos: [0, 1.3, 0], explode: [0, 0.85, -0.1],
    shapes: [{ kind: "box", size: [0.55, 0.22, 0.55] }],
  },
  {
    id: "cassette", name: "Wafer cassette loader", system: "Material handling", role: "none",
    fn: "Holds up to 25 wafers and loads them onto the chuck.",
    pos: [-0.55, 0.95, 0.3], explode: [-0.5, 0.15, 0.4],
    shapes: [{ kind: "box", size: [0.25, 0.3, 0.25] }],
  },
  {
    id: "microscope", name: "Alignment microscope", system: "Vision", role: "none",
    fn: "Aligns the wafer to the probe needles before testing starts.",
    pos: [0.4, 1.15, 0.3], explode: [0.45, 0.45, 0.4],
    shapes: [{ kind: "cyl", r: 0.035, h: 0.25 }, { kind: "cyl", r: 0.05, h: 0.06, pos: [0, 0.15, 0] }],
  },
];

const BY_TYPE: Record<string, [string, Part[]]> = {
  "Wire Bonder": ["Wire bonder", WIRE_BONDER],
  "Die Attach": ["Die attach", DIE_ATTACH],
  "Mold Press": ["Mold press", MOLD_PRESS],
  "Final Tester": ["Final tester", FINAL_TESTER],
  "Wafer Prober": ["Wafer prober", WAFER_PROBER],
};

export function machineModel(eqType: string): MachineModel {
  const [title, own] = BY_TYPE[eqType] ?? ["Generic tool", []];
  return { type: eqType, title, parts: [...common(), ...own] };
}
