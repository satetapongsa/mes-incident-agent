// Wafer prep and assembly tools: dicing saw, die attach, wire bonder, mold press.
import { X, along, ball, box, cornerBolts, cyl, fan, motor, pipe, rail, ring, spread, vents, type Layout, type Part, type Shape } from "./kit";

export interface ModelDef { title: string; category: string; layout: Layout; parts: Part[] }

export const SMALL: Layout = {
  w: 1.6, d: 1.1, h: 0.75,
  tower: [-0.7, 0.79, -0.45], hmi: [0.6, 1.05, 0.6], scanner: [-0.55, 0.9, 0.55], estop: [-0.3, 0.62, 0.566],
};

const slots = (n: number, w: number, d: number, y0: number, gap: number, x = 0): Shape[] =>
  Array.from({ length: n }, (_, i) => box([w, 0.004, d], [x, y0 + i * gap, 0]));

export const WIRE_BONDER: ModelDef = {
  title: "Wire bonder", category: "Assembly", layout: SMALL,
  parts: [
    {
      id: "xy_table", name: "XY table", system: "Motion", role: "none",
      fn: "Linear-motor table that moves the bond head over every pad with micrometre accuracy.",
      pos: [0, 0.82, -0.05], explode: [0, 0.15, -0.35],
      shapes: [
        box([0.9, 0.05, 0.6]),
        ...rail(0.8, [0, 0.035, -0.2], "x", [-0.1, 0.1]),
        ...rail(0.8, [0, 0.035, 0.2], "x", [-0.1, 0.1]),
        box([0.45, 0.04, 0.48], [0, 0.085, 0]),
        ...rail(0.4, [-0.15, 0.115, 0], "z", [0]),
        ...rail(0.4, [0.15, 0.115, 0], "z", [0]),
        ...motor([0.5, 0.06, -0.2], "x"),
        ...motor([0.28, 0.12, -0.26], "z", 0.03, 0.09),
        ...spread(-0.35, 0.3, 9).map((x) => box([0.06, 0.03, 0.04], [x, 0.04, -0.33])),   // cable chain
        ...cornerBolts(0.9, 0.6, 0.03),
      ],
    },
    {
      id: "bond_head", name: "Bond head", system: "Process", role: "primary",
      fn: "Moves the capillary down to the pad and applies bond force. Most machine-stop alarms come from here.",
      pos: [0, 1.15, -0.05], explode: [0, 0.55, -0.15],
      shapes: [
        box([0.26, 0.22, 0.3]),
        box([0.08, 0.32, 0.08], [0, -0.2, 0.1]),
        ...motor([0, 0.17, -0.05], "y", 0.045, 0.12),
        box([0.03, 0.28, 0.02], [-0.1, -0.05, 0.16]),                                     // Z guide
        box([0.03, 0.28, 0.02], [0.1, -0.05, 0.16]),
        box([0.18, 0.05, 0.06], [0, -0.13, 0.18]),                                        // bond arm
        ...vents(4, 0.18, 0.03, [0, -0.05, -0.155], "z"),
      ],
    },
    {
      id: "transducer", name: "Ultrasonic transducer", system: "Process", role: "none",
      fn: "Turns electrical power into 120 kHz vibration that welds the wire to the pad.",
      pos: [0, 0.98, 0.18], explode: [0, 0.4, 0.35],
      shapes: [
        cyl(0.025, 0.3, [0, 0, 0], { rTop: 0.012, rot: [X, 0, 0] }),
        ring(0.03, 0.006, [0, 0, -0.08]),
        cyl(0.03, 0.05, [0, 0, -0.14], { rot: along("z") }),
        ...pipe([[0, 0.03, -0.16], [0, 0.12, -0.16]], 0.005),
      ],
    },
    {
      id: "capillary", name: "Capillary and wire clamp", system: "Process", role: "none",
      fn: "Ceramic tip the gold or copper wire runs through. Worn capillaries cause wire breaks.",
      pos: [0, 0.92, 0.33], explode: [0, 0.3, 0.6],
      shapes: [
        cyl(0.002, 0.08, [0, 0, 0], { rTop: 0.012 }),
        box([0.04, 0.02, 0.03], [0, 0.06, 0]),
        box([0.012, 0.03, 0.02], [-0.012, 0.09, 0]),
        box([0.012, 0.03, 0.02], [0.012, 0.09, 0]),
        cyl(0.0015, 0.12, [0, 0.16, 0]),
      ],
    },
    {
      id: "efo", name: "EFO wand (spark electrode)", system: "Process", role: "none",
      fn: "Makes a small spark that melts the wire tip into a free-air ball before each first bond.",
      pos: [0.07, 0.9, 0.34], explode: [0.3, 0.25, 0.55],
      shapes: [box([0.03, 0.03, 0.05], [0.04, 0, 0]), cyl(0.004, 0.06, [0.01, 0, 0], { rot: along("x") }), ...pipe([[0.05, 0, -0.025], [0.05, 0, -0.12], [0.05, 0.1, -0.12]], 0.004)],
    },
    {
      id: "wire_spool", name: "Wire spool", system: "Material handling", role: "none",
      fn: "Holds the bonding wire (25 um gold or copper) and feeds it to the capillary.",
      pos: [-0.25, 1.38, -0.15], explode: [-0.35, 0.55, -0.25],
      shapes: [
        cyl(0.04, 0.06, [0, 0, 0], { rot: [0, 0, X] }),
        cyl(0.065, 0.006, [-0.033, 0, 0], { rot: [0, 0, X] }),
        cyl(0.065, 0.006, [0.033, 0, 0], { rot: [0, 0, X] }),
        cyl(0.01, 0.12, [0, 0, 0], { rot: [0, 0, X] }),
        box([0.03, 0.16, 0.03], [-0.07, -0.08, 0]),
        ...pipe([[0, -0.06, 0.04], [0, -0.06, 0.2], [0.25, -0.06, 0.2], [0.25, -0.3, 0.2]], 0.006),   // air guide
      ],
    },
    {
      id: "camera", name: "Vision camera (PRS)", system: "Vision", role: "none",
      fn: "Finds the pads and leads before every bond (pattern recognition).",
      pos: [0.2, 1.12, 0.12], explode: [0.35, 0.45, 0.25],
      shapes: [
        cyl(0.035, 0.18),
        box([0.08, 0.08, 0.08], [0, 0.12, 0]),
        ring(0.045, 0.008, [0, -0.1, 0], [X, 0, 0]),
        cyl(0.03, 0.02, [0, -0.095, 0], { rTop: 0.04 }),
        ...pipe([[0, 0.16, 0], [0, 0.22, 0], [-0.2, 0.22, 0]], 0.006),
      ],
    },
    {
      id: "heater", name: "Heater block and work holder", system: "Process", role: "work_area",
      fn: "Clamps the lead frame and heats it to about 200 C during bonding. The lot being processed sits here.",
      pos: [0, 0.83, 0.33], explode: [0, 0.05, 0.75],
      shapes: [
        box([0.9, 0.04, 0.16]),
        ...[-0.3, -0.15, 0, 0.15, 0.3].map((x) => box([0.1, 0.012, 0.1], [x, 0.026, 0])),
        box([0.5, 0.008, 0.12], [0, 0.04, 0]),                                            // window clamp
        ...[-0.04, 0.04].map((z) => cyl(0.008, 0.85, [0, -0.012, z], { rot: along("x") })), // heater cartridges
        ...pipe([[0.45, -0.012, 0.04], [0.52, -0.012, 0.04], [0.52, -0.2, 0.04]], 0.004),
      ],
    },
    {
      id: "indexer", name: "Lead-frame indexer", system: "Material handling", role: "none",
      fn: "Grips the lead-frame strip and steps it under the bond head one unit at a time.",
      pos: [0, 0.88, 0.42], explode: [0, 0.1, 0.95],
      shapes: [
        box([1.1, 0.02, 0.02], [0, 0, -0.06]),
        box([1.1, 0.02, 0.02], [0, 0, 0.06]),
        ...[-0.2, 0.2].flatMap((x) => [box([0.04, 0.03, 0.03], [x, 0.02, -0.06]), box([0.04, 0.03, 0.03], [x, 0.02, 0.06])]),
        ...motor([0.6, 0, 0], "x", 0.025, 0.08),
      ],
    },
    {
      id: "magazines", name: "Input / output magazines", system: "Material handling", role: "none",
      fn: "Elevators that feed lead-frame strips in and stack bonded strips out.",
      pos: [0, 0.98, 0.33], explode: [0, 0.15, 1.2],
      shapes: [
        ...[-0.62, 0.62].flatMap((x) => [
          box([0.14, 0.32, 0.18], [x, 0, 0]),
          ...slots(10, 0.13, 0.17, -0.14, 0.03, x),
          box([0.02, 0.5, 0.02], [x - 0.08, -0.05, -0.1]),
          ...motor([x, -0.22, -0.12], "y", 0.025, 0.06),
        ]),
      ],
    },
  ],
};

export const DIE_ATTACH: ModelDef = {
  title: "Die attach", category: "Assembly", layout: SMALL,
  parts: [
    {
      id: "wafer_table", name: "Wafer table and ejector", system: "Material handling", role: "work_area",
      fn: "Holds the sawn wafer; ejector needles push each die up so the head can pick it.",
      pos: [-0.3, 0.86, -0.05], explode: [-0.35, 0.15, -0.3],
      shapes: [
        cyl(0.26, 0.04, [0, 0, 0], { seg: 48 }),
        ring(0.24, 0.012, [0, 0.025, 0], [X, 0, 0]),
        ring(0.2, 0.004, [0, 0.022, 0], [X, 0, 0]),
        cyl(0.03, 0.12, [0, -0.08, 0]),
        cyl(0.008, 0.03, [0, 0.03, 0], { rTop: 0.002 }),
        box([0.5, 0.03, 0.5], [0, -0.04, 0]),
        ...motor([0.3, -0.04, 0], "x", 0.03, 0.08),
        ...motor([0, -0.04, 0.3], "z", 0.03, 0.08),
      ],
    },
    {
      id: "gantry", name: "Pick-and-place gantry", system: "Motion", role: "none",
      fn: "Beam that carries the bond head from the wafer to the lead frame.",
      pos: [0, 1.3, -0.05], explode: [0, 0.5, -0.35],
      shapes: [
        box([1.2, 0.08, 0.1]),
        box([0.06, 0.5, 0.06], [-0.57, -0.25, 0]),
        box([0.06, 0.5, 0.06], [0.57, -0.25, 0]),
        ...rail(1.1, [0, 0.05, 0.03], "x", [0]),
        ...motor([0.62, 0.05, 0], "x", 0.035, 0.1),
        ...spread(-0.5, 0.45, 10).map((x) => box([0.05, 0.025, 0.04], [x, 0.06, -0.07])),
      ],
    },
    {
      id: "pick_head", name: "Bond head and collet", system: "Process", role: "primary",
      fn: "Picks the die with a vacuum collet and places it on the epoxy with controlled force.",
      pos: [0, 1.1, 0], explode: [0, 0.4, 0.2],
      shapes: [
        box([0.14, 0.24, 0.14]),
        cyl(0.02, 0.12, [0, -0.18, 0], { rTop: 0.008 }),
        box([0.16, 0.06, 0.06], [0, -0.1, 0]),
        ...motor([0, 0.17, 0], "y", 0.03, 0.08),
        ...pipe([[0.07, 0.05, 0], [0.12, 0.05, 0], [0.12, 0.2, 0]], 0.005),               // vacuum line
      ],
    },
    {
      id: "dispenser", name: "Epoxy dispenser", system: "Process", role: "none",
      fn: "Syringe that writes the die-attach epoxy pattern before the die is placed.",
      pos: [0.3, 1.05, 0.15], explode: [0.35, 0.35, 0.35],
      shapes: [
        cyl(0.035, 0.22),
        cyl(0.008, 0.06, [0, -0.14, 0], { rTop: 0.003 }),
        cyl(0.04, 0.02, [0, 0.12, 0]),
        box([0.05, 0.2, 0.05], [0.07, 0, 0]),
        ...pipe([[0, 0.13, 0], [0, 0.22, 0], [-0.15, 0.22, 0]], 0.006),
      ],
    },
    {
      id: "bond_stage", name: "Bond stage and lead-frame track", system: "Material handling", role: "none",
      fn: "Indexes the lead frame under the head and heats it for epoxy cure.",
      pos: [0.3, 0.82, 0.25], explode: [0.25, 0.05, 0.7],
      shapes: [
        box([0.9, 0.04, 0.16]),
        box([0.9, 0.02, 0.03], [0, 0.03, -0.07]),
        box([0.9, 0.02, 0.03], [0, 0.03, 0.07]),
        ...spread(-0.35, 0.35, 6).map((x) => box([0.1, 0.006, 0.1], [x, 0.024, 0])),
      ],
    },
    {
      id: "magazines", name: "Input / output magazines", system: "Material handling", role: "none",
      fn: "Elevators that feed lead-frame strips in and stack finished strips out.",
      pos: [0.3, 0.98, 0.25], explode: [0.25, 0.15, 1.1],
      shapes: [-0.55, 0.55].flatMap((x) => [box([0.12, 0.3, 0.17], [x, 0, 0]), ...slots(9, 0.11, 0.16, -0.12, 0.03, x)]),
    },
    {
      id: "wafer_cassette", name: "Wafer cassette elevator", system: "Material handling", role: "none",
      fn: "Stores framed wafers and pushes one at a time onto the wafer table.",
      pos: [-0.62, 0.95, -0.35], explode: [-0.45, 0.2, -0.35],
      shapes: [box([0.3, 0.32, 0.3]), ...slots(8, 0.28, 0.28, -0.13, 0.035), box([0.03, 0.55, 0.03], [0.17, -0.05, 0.12])],
    },
    {
      id: "camera", name: "Vision camera (PRS)", system: "Vision", role: "none",
      fn: "Checks die position and rotation before pick and after place.",
      pos: [-0.3, 1.2, 0.15], explode: [-0.4, 0.45, 0.3],
      shapes: [cyl(0.035, 0.16), box([0.07, 0.07, 0.07], [0, 0.11, 0]), ring(0.045, 0.007, [0, -0.09, 0], [X, 0, 0])],
    },
  ],
};

export const MOLD_PRESS: ModelDef = {
  title: "Mold press", category: "Assembly", layout: SMALL,
  parts: [
    {
      id: "bottom_platen", name: "Bottom platen", system: "Press", role: "none",
      fn: "Fixed lower plate that holds the bottom mold half.",
      pos: [0, 0.82, 0], explode: [0, -0.05, 0.3],
      shapes: [box([1.0, 0.1, 0.8]), ...cornerBolts(1.0, 0.8, 0.055, 0.08, 0.015)],
    },
    {
      id: "mold_chase", name: "Mold chase and cavities", system: "Process", role: "work_area",
      fn: "Heated mold (about 175 C) where the epoxy compound encapsulates the lead frames.",
      pos: [0, 0.93, 0], explode: [0, 0.3, 0.55],
      shapes: [
        box([0.8, 0.1, 0.6]),
        ...[-0.25, 0, 0.25].map((x) => box([0.18, 0.02, 0.45], [x, 0.06, 0])),
        ...[-0.25, 0, 0.25].flatMap((x) => spread(-0.17, 0.17, 5).map((z) => box([0.12, 0.004, 0.05], [x, 0.072, z]))),
        ...[-0.2, 0.2].map((z) => cyl(0.01, 0.82, [0, -0.02, z], { rot: along("x") })),   // heater rods
      ],
    },
    {
      id: "top_platen", name: "Top platen (moving)", system: "Press", role: "primary",
      fn: "Moving plate that closes the mold with up to 100 tons. Temperature and pressure alarms come from here.",
      pos: [0, 1.2, 0], explode: [0, 0.65, 0],
      shapes: [box([1.0, 0.12, 0.8]), ...([[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]] as [number, number][]).map(([x, z]) => cyl(0.05, 0.13, [x, 0, z]))],
    },
    {
      id: "tie_bars", name: "Tie bars", system: "Press", role: "none",
      fn: "Four steel columns that guide the moving platen and take the clamp force.",
      pos: [0, 0.82, 0], explode: [0, 0.3, -0.45],
      shapes: ([[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]] as [number, number][]).flatMap(([x, z]) => [
        cyl(0.035, 0.85, [x, 0.42, z]), cyl(0.05, 0.04, [x, 0.86, z], { seg: 6 }),
      ]),
    },
    {
      id: "crown", name: "Press crown", system: "Press", role: "none",
      fn: "Top beam that ties the columns together and carries the transfer unit.",
      pos: [0, 1.7, 0], explode: [0, 1.15, -0.1],
      shapes: [box([1.0, 0.1, 0.8]), ...cornerBolts(1.0, 0.8, 0.055, 0.08, 0.02)],
    },
    {
      id: "plunger", name: "Transfer plunger", system: "Process", role: "none",
      fn: "Pushes melted compound from the pot into the cavities.",
      pos: [0, 1.45, 0], explode: [0, 0.95, 0.15],
      shapes: [cyl(0.06, 0.25), cyl(0.02, 0.15, [0, -0.18, 0]), ...motor([0, 0.17, 0], "y", 0.045, 0.1)],
    },
    {
      id: "pellet_feeder", name: "Compound pellet feeder", system: "Material handling", role: "none",
      fn: "Drops epoxy compound pellets into the transfer pot before each shot.",
      pos: [0.6, 1.2, 0.3], explode: [0.5, 0.45, 0.4],
      shapes: [cyl(0.08, 0.22, [0, 0.1, 0], { rTop: 0.1 }), cyl(0.03, 0.08, [0, -0.05, 0], { rTop: 0.08 }), ...pipe([[0, -0.09, 0], [0, -0.15, 0], [-0.45, -0.15, 0]], 0.015)],
    },
    {
      id: "degate", name: "Degate and cull station", system: "Material handling", role: "none",
      fn: "Breaks the runners and culls off the molded strips after the mold opens.",
      pos: [-0.6, 0.92, 0.25], explode: [-0.5, 0.1, 0.5],
      shapes: [box([0.3, 0.12, 0.3]), box([0.26, 0.04, 0.26], [0, 0.1, 0]), box([0.2, 0.1, 0.15], [0, -0.15, 0.08])],
    },
    {
      id: "hydraulics", name: "Hydraulic unit", system: "Press", role: "none",
      fn: "Pump and valves that drive the clamp and the transfer plunger.",
      pos: [-0.55, 0.35, 0.2], explode: [-0.5, -0.1, 0.4],
      shapes: [
        box([0.35, 0.3, 0.4]),
        cyl(0.07, 0.3, [0, 0.3, 0]),
        ...motor([0.12, 0.3, 0.1], "y", 0.04, 0.12),
        ...pipe([[0, 0.45, 0], [0, 0.55, 0], [0.55, 0.55, 0]], 0.012),
        cyl(0.03, 0.02, [-0.1, 0.16, 0.12], { seg: 16 }),                                   // gauge
      ],
    },
    {
      id: "temp_ctrl", name: "Mold temperature controller", system: "Control", role: "none",
      fn: "Keeps the mold halves at the set temperature with heater zones and thermocouples.",
      pos: [0.6, 0.45, 0.4], explode: [0.4, -0.1, 0.55],
      shapes: [box([0.25, 0.3, 0.12]), box([0.14, 0.06, 0.005], [0, 0.06, 0.062]), ...vents(4, 0.18, 0.025, [0, -0.12, 0.062], "z"), ...fan(0.04, [0, -0.01, -0.062])],
    },
  ],
};

export const DICING_SAW: ModelDef = {
  title: "Dicing saw", category: "Wafer prep",
  layout: { w: 1.3, d: 1.2, h: 0.8, tower: [-0.55, 0.84, -0.5], hmi: [0.45, 1.15, 0.65], scanner: [-0.45, 0.95, 0.6], estop: [-0.2, 0.65, 0.616] },
  parts: [
    {
      id: "hood", name: "Process hood with window", system: "Structure", role: "none", shell: true,
      fn: "Splash-proof cover over the cutting area. The interlock stops the spindle when it opens.",
      pos: [0, 0.84, 0], explode: [0, 0.9, 0],
      shapes: [box([1.28, 0.6, 1.0], [0, 0.3, 0]), box([0.8, 0.35, 0.01], [0, 0.32, 0.506]), box([0.1, 0.02, 0.03], [0, 0.08, 0.52])],
    },
    {
      id: "spindle", name: "Spindle and dicing blade", system: "Process", role: "primary",
      fn: "Air-bearing spindle turning the diamond blade at 30,000 rpm. Blade wear and chipping stop the tool here.",
      pos: [0.12, 1.08, 0.05], explode: [0.3, 0.45, 0.2],
      shapes: [
        cyl(0.05, 0.32, [0, 0, 0], { rot: along("x") }),
        cyl(0.06, 0.04, [0.18, 0, 0], { rot: along("x") }),
        cyl(0.03, 0.004, [-0.17, 0, 0], { rot: along("x"), seg: 40 }),                    // blade
        box([0.06, 0.07, 0.09], [-0.17, 0.03, 0]),                                         // blade cover
        ...pipe([[0.2, 0.05, 0], [0.2, 0.15, 0], [0.4, 0.15, 0]], 0.008),
      ],
    },
    {
      id: "z_axis", name: "Y/Z axis column", system: "Motion", role: "none",
      fn: "Moves the spindle down to cutting depth and steps it to the next street.",
      pos: [0.25, 1.1, -0.25], explode: [0.4, 0.5, -0.35],
      shapes: [
        box([0.2, 0.4, 0.12]),
        ...rail(0.35, [0, 0, 0.07], "x", [0]),
        ...motor([0, 0.25, 0], "y", 0.035, 0.1),
        box([0.14, 0.14, 0.24], [-0.1, -0.05, 0.16]),
      ],
    },
    {
      id: "chuck_table", name: "Chuck table (cutting table)", system: "Motion", role: "work_area",
      fn: "Porous vacuum table that holds the framed wafer and feeds it under the blade. The lot being cut sits here.",
      pos: [-0.05, 0.86, 0.05], explode: [-0.1, 0.05, 0.5],
      shapes: [
        cyl(0.16, 0.03, [0, 0.015, 0], { seg: 48 }),
        ring(0.2, 0.01, [0, 0.03, 0], [X, 0, 0]),
        cyl(0.21, 0.02, [0, -0.01, 0], { seg: 48 }),
        box([0.3, 0.04, 0.3], [0, -0.04, 0]),
        ...spread(-0.45, -0.2, 6).map((x) => box([0.02, 0.03, 0.26], [x, -0.05, 0])),        // bellows
        ...spread(0.2, 0.45, 6).map((x) => box([0.02, 0.03, 0.26], [x, -0.05, 0])),
      ],
    },
    {
      id: "nozzles", name: "Cutting water nozzles", system: "Process", role: "none",
      fn: "Spray DI water on the blade to cool it and wash silicon dust off the wafer.",
      pos: [-0.05, 1.04, 0.05], explode: [-0.2, 0.55, 0.35],
      shapes: [...pipe([[0, 0, -0.04], [0, 0, 0.04]], 0.006), ...pipe([[0, 0, 0.04], [0, 0.1, 0.04], [0, 0.1, -0.3]], 0.006), ...pipe([[0, 0, -0.04], [0, 0.08, -0.04], [0, 0.08, -0.3]], 0.006)],
    },
    {
      id: "microscope", name: "Alignment microscope", system: "Vision", role: "none",
      fn: "Finds the cutting streets and checks kerf width after each cut.",
      pos: [-0.25, 1.12, 0.05], explode: [-0.4, 0.45, 0.25],
      shapes: [cyl(0.03, 0.2), box([0.07, 0.07, 0.1], [0, 0.13, 0]), ring(0.04, 0.007, [0, -0.1, 0], [X, 0, 0])],
    },
    {
      id: "height_sensor", name: "Blade height sensor", system: "Vision", role: "none",
      fn: "Non-contact sensor that measures blade wear and sets the cutting height.",
      pos: [0.25, 0.9, 0.25], explode: [0.45, 0.15, 0.45],
      shapes: [box([0.08, 0.06, 0.06]), cyl(0.012, 0.03, [0, 0.04, 0])],
    },
    {
      id: "cassette", name: "Cassette elevator", system: "Material handling", role: "none",
      fn: "Holds the framed wafers and lifts each one to the transfer arm.",
      pos: [-0.5, 1.05, -0.3], explode: [-0.45, 0.35, -0.35],
      shapes: [box([0.3, 0.3, 0.3]), ...slots(9, 0.28, 0.28, -0.13, 0.03), box([0.03, 0.6, 0.03], [0.17, -0.1, -0.12]), ...motor([0, -0.22, 0], "y", 0.03, 0.08)],
    },
    {
      id: "spinner", name: "Spinner cleaner", system: "Process", role: "none",
      fn: "Spins and rinses the wafer after cutting, then dries it with clean air.",
      pos: [-0.45, 0.92, 0.25], explode: [-0.55, 0.15, 0.45],
      shapes: [cyl(0.15, 0.12, [0, 0, 0], { seg: 36 }), ring(0.15, 0.01, [0, 0.06, 0], [X, 0, 0]), cyl(0.12, 0.01, [0, 0.03, 0], { seg: 36 }), ...pipe([[0.15, 0.03, 0], [0.22, 0.03, 0], [0.22, 0.15, 0], [0.05, 0.15, 0]], 0.005)],
    },
    {
      id: "di_unit", name: "DI water and CO2 unit", system: "Utilities", role: "none",
      fn: "Supplies filtered DI water with CO2 added so static does not damage the dies.",
      pos: [0.45, 0.35, -0.4], explode: [0.4, -0.15, -0.4],
      shapes: [cyl(0.06, 0.4, [0, 0, 0]), cyl(0.06, 0.4, [0.15, 0, 0]), ...pipe([[0, 0.2, 0], [0, 0.3, 0], [0.15, 0.3, 0], [0.15, 0.2, 0]], 0.01), ball(0.02, [0.07, 0.3, 0.06])],
    },
  ],
};

