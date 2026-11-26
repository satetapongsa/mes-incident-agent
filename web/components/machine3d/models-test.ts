// Test, packing and storage: wafer prober, final tester, burn-in oven, vision inspection, tape and reel, stocker.
import { X, along, ball, box, cornerBolts, cyl, door, fan, motor, pipe, rail, ring, spread, vents, type Shape } from "./kit";
import { SMALL, type ModelDef } from "./models-assembly";

export const FINAL_TESTER: ModelDef = {
  title: "Final tester", category: "Test", layout: SMALL,
  parts: [
    {
      id: "handler", name: "Test handler", system: "Material handling", role: "work_area",
      fn: "Picks packaged units from trays, puts them in the test sockets and sorts them by result.",
      pos: [-0.2, 0.95, 0.05], explode: [-0.3, 0.2, 0.4],
      shapes: [
        box([0.9, 0.3, 0.7]),
        ...[-0.25, 0, 0.25].map((x) => box([0.18, 0.03, 0.24], [x, 0.17, 0.12])),
        ...[-0.25, 0, 0.25].flatMap((x) => [0.17, 0.2, 0.23].map((y) => box([0.17, 0.006, 0.23], [x, y + 0.01, 0.12]))),
        ...rail(0.8, [0, 0.2, -0.2], "x", [0.1]),
        box([0.06, 0.12, 0.06], [0.1, 0.27, -0.2]),
        ...vents(4, 0.6, 0.04, [0, -0.1, 0.352], "z"),
      ],
    },
    {
      id: "load_board", name: "Load board and sockets", system: "Test", role: "none",
      fn: "Contact sockets that connect each unit to the tester. Worn sockets cause false failures.",
      pos: [-0.2, 1.13, -0.15], explode: [-0.2, 0.45, -0.1],
      shapes: [
        box([0.45, 0.025, 0.3]),
        ...[-0.12, 0, 0.12].flatMap((x) => [-0.06, 0.06].map((z) => box([0.06, 0.03, 0.06], [x, 0.025, z]))),
        ...cornerBolts(0.45, 0.3, 0.015, 0.02, 0.006),
      ],
    },
    {
      id: "thermal", name: "Thermal chamber (hot / cold test)", system: "Test", role: "none",
      fn: "Soaks the units at -40 C or +125 C before contact so they are tested at their rated temperature.",
      pos: [-0.55, 1.2, 0.15], explode: [-0.5, 0.5, 0.3],
      shapes: [box([0.25, 0.2, 0.3]), ...pipe([[0, 0.1, 0], [0, 0.25, 0], [-0.3, 0.25, 0]], 0.02), box([0.2, 0.15, 0.005], [0, 0, 0.152])],
    },
    {
      id: "test_head", name: "Test head", system: "Test", role: "primary",
      fn: "Pin electronics that drive and measure every pin of the device under test.",
      pos: [-0.2, 1.35, -0.15], explode: [-0.2, 0.85, -0.25],
      shapes: [
        box([0.5, 0.25, 0.4]),
        cyl(0.05, 0.25, [0.3, 0, 0], { rot: [0, 0, X] }),
        ...spread(-0.18, 0.18, 7).map((x) => box([0.02, 0.2, 0.005], [x, 0, 0.203])),
        ...pipe([[0.42, 0, 0], [0.55, 0, 0], [0.55, -0.4, 0], [1.0, -0.4, 0]], 0.04),     // cable bundle to mainframe
      ],
    },
    {
      id: "manipulator", name: "Test head manipulator", system: "Test", role: "none",
      fn: "Arm that docks the heavy test head onto the handler.",
      pos: [0.3, 0.8, -0.35], explode: [0.35, 0.2, -0.45],
      shapes: [box([0.1, 0.65, 0.1], [0, 0.32, 0]), box([0.4, 0.08, 0.08], [-0.2, 0.62, 0]), cyl(0.06, 0.08, [0, 0.62, 0], { rot: along("z") }), box([0.25, 0.04, 0.25], [0, 0.02, 0])],
    },
    {
      id: "mainframe", name: "Tester mainframe", system: "Test", role: "none",
      fn: "Power supplies, clocks and instruments that the test head is cabled to.",
      pos: [0.55, 0, -1.05], explode: [0.3, 0, -0.55],
      shapes: [box([0.7, 1.5, 0.6], [0, 0.75, 0]), ...door(0.3, 1.2, [-0.17, 0.75, 0.306]), ...door(0.3, 1.2, [0.17, 0.75, 0.306], false), ...fan(0.08, [0, 1.5, 0], "y"), ...fan(0.08, [0.2, 1.5, 0], "y")],
    },
    {
      id: "cooling", name: "Cooling fans", system: "Test", role: "none",
      fn: "Keep the test head electronics at a stable temperature.",
      pos: [-0.2, 1.5, -0.15], explode: [-0.2, 1.15, -0.25],
      shapes: [-0.15, 0, 0.15].flatMap((x) => fan(0.05, [x, 0, 0], "y")),
    },
    {
      id: "bins", name: "Sort bins and output trays", system: "Material handling", role: "none",
      fn: "Good units go to the pass tray; failed units are sorted into bins by fail code.",
      pos: [0.4, 0.95, 0.3], explode: [0.4, 0.15, 0.5],
      shapes: [...spread(-0.1, 0.1, 3).map((x) => box([0.06, 0.12, 0.12], [x, 0.06, 0])), box([0.22, 0.03, 0.2], [0, 0, 0.18])],
    },
  ],
};

export const WAFER_PROBER: ModelDef = {
  title: "Wafer prober", category: "Wafer test", layout: SMALL,
  parts: [
    {
      id: "chuck", name: "Wafer chuck and XYZ stage", system: "Motion", role: "work_area",
      fn: "Vacuum chuck that holds the wafer and steps it die by die under the probe card.",
      pos: [0, 0.85, 0], explode: [0, 0.05, 0.4],
      shapes: [
        box([0.6, 0.06, 0.6]),
        cyl(0.2, 0.04, [0, 0.06, 0], { seg: 48 }),
        ...[0.05, 0.1, 0.15].map((r) => ring(r, 0.002, [0, 0.081, 0], [X, 0, 0])),
        ...rail(0.55, [0, -0.04, -0.22], "x", [0]), ...rail(0.55, [0, -0.04, 0.22], "x", [0]),
        ...motor([0.33, -0.02, 0], "x", 0.03, 0.08), ...motor([0, -0.02, 0.33], "z", 0.03, 0.08),
      ],
    },
    {
      id: "probe_card", name: "Probe card", system: "Test", role: "primary",
      fn: "Needles that touch every pad of the die. Needle wear and contamination cause most stops.",
      pos: [0, 1.1, 0], explode: [0, 0.45, 0.1],
      shapes: [cyl(0.22, 0.02, [0, 0, 0], { seg: 48 }), ring(0.12, 0.01, [0, 0, 0], [X, 0, 0]), ...spread(0, Math.PI * 1.75, 8).map((a) => cyl(0.002, 0.05, [Math.cos(a) * 0.04, -0.025, Math.sin(a) * 0.04], { rTop: 0.004 })), ring(0.23, 0.012, [0, 0.015, 0], [X, 0, 0])],
    },
    {
      id: "test_head", name: "Test head (docked)", system: "Test", role: "none",
      fn: "Tester electronics docked on top of the prober.",
      pos: [0, 1.3, 0], explode: [0, 0.85, -0.1],
      shapes: [box([0.55, 0.22, 0.55]), ...[-0.2, 0, 0.2].flatMap((x) => fan(0.05, [x, 0.111, 0], "y")), ...pipe([[0.28, 0, 0], [0.5, 0, 0], [0.5, 0.3, 0]], 0.035)],
    },
    {
      id: "card_changer", name: "Probe card changer", system: "Material handling", role: "none",
      fn: "Stores spare probe cards and swaps them in without opening the head plate.",
      pos: [0.55, 1.0, -0.25], explode: [0.45, 0.3, -0.35],
      shapes: [box([0.25, 0.25, 0.3]), ...[0, 0.06, 0.12].map((y) => box([0.22, 0.01, 0.27], [0, -0.06 + y, 0]))],
    },
    {
      id: "cassette", name: "Wafer cassette loader", system: "Material handling", role: "none",
      fn: "Holds up to 25 wafers and loads them onto the chuck.",
      pos: [-0.55, 0.95, 0.3], explode: [-0.5, 0.15, 0.4],
      shapes: [box([0.25, 0.3, 0.25]), ...spread(-0.12, 0.12, 9).map((y) => box([0.23, 0.003, 0.23], [0, y, 0])), box([0.08, 0.1, 0.25], [0.2, -0.1, 0])],
    },
    {
      id: "ocr", name: "Wafer ID reader", system: "Vision", role: "none",
      fn: "Reads the laser-scribed wafer ID so test results are stored against the right wafer.",
      pos: [-0.35, 1.0, 0.3], explode: [-0.4, 0.3, 0.5],
      shapes: [box([0.06, 0.06, 0.08]), cyl(0.015, 0.03, [0, -0.04, 0])],
    },
    {
      id: "microscope", name: "Alignment microscope", system: "Vision", role: "none",
      fn: "Aligns the wafer to the probe needles before testing starts.",
      pos: [0.4, 1.15, 0.3], explode: [0.45, 0.45, 0.4],
      shapes: [cyl(0.035, 0.25), cyl(0.05, 0.06, [0, 0.15, 0]), ring(0.045, 0.007, [0, -0.13, 0], [X, 0, 0])],
    },
    {
      id: "hot_chuck", name: "Hot chuck controller", system: "Control", role: "none",
      fn: "Heats or cools the chuck so wafers are probed at the required temperature.",
      pos: [-0.5, 0.4, 0.35], explode: [-0.4, -0.1, 0.45],
      shapes: [box([0.3, 0.25, 0.15]), box([0.12, 0.05, 0.005], [0, 0.05, 0.077]), ...fan(0.05, [0, -0.04, 0.077])],
    },
  ],
};

// ---- burn-in oven: tall double-door chamber (about 2.2 m) ------------------------------------------------------
const BH = 2.0;
export const BURN_IN_OVEN: ModelDef = {
  title: "Burn-in oven", category: "Test",
  layout: {
    w: 1.9, d: 1.2, h: BH,
    base: [
      box([1.9, BH, 1.2], [0, BH / 2 + 0.08, 0]), box([1.94, 0.08, 1.24], [0, 0.04, 0]), box([1.94, 0.04, 1.24], [0, BH + 0.1, 0]),
      ...vents(8, 0.8, 0.05, [-0.951, 0.4, 0], "x"), ...vents(8, 0.8, 0.05, [0.951, 0.4, 0], "x"),
      ...[-0.85, 0.85].flatMap((x) => [-0.5, 0.5].map((z) => cyl(0.04, 0.08, [x, 0.04, z], { seg: 16 }))),
    ],
    cab: { h: 1.8, z: -0.2 },
    tower: [-0.8, BH + 0.12, -0.45], hmi: [0.6, 1.5, 0.64], hmiRot: [0, 0, 0],
    scanner: [-0.75, 1.25, 0.68], estop: [0.75, 1.2, 0.62],
  },
  parts: [
    {
      id: "doors", name: "Chamber doors and seal", system: "Structure", role: "none", shell: true,
      fn: "Insulated double doors with a silicone seal; a lock keeps them shut while the chamber is hot.",
      pos: [0, 0.1, 0.61], explode: [0, 0, 0.7],
      shapes: [
        box([0.82, 1.7, 0.05], [-0.42, 0.95, 0]), box([0.82, 1.7, 0.05], [0.42, 0.95, 0]),
        box([0.5, 0.4, 0.01], [-0.42, 1.35, 0.03]), box([0.5, 0.4, 0.01], [0.42, 1.35, 0.03]),
        box([0.03, 0.4, 0.05], [-0.07, 0.95, 0.05]), box([0.03, 0.4, 0.05], [0.07, 0.95, 0.05]),
      ],
    },
    {
      id: "bib_rack", name: "Burn-in boards (BIB) rack", system: "Material handling", role: "work_area",
      fn: "Shelves of burn-in boards, each holding up to 200 units in sockets. The lot under stress sits here.",
      pos: [0, 0.2, 0.05], explode: [0, 0.1, 1.3],
      shapes: [
        ...[-0.8, 0.8].flatMap((x) => [-0.45, 0.45].map((z) => box([0.03, 1.6, 0.03], [x, 0.8, z]))),
        ...spread(0.15, 1.5, 8).flatMap((y) => [
          box([1.55, 0.015, 0.85], [0, y, 0]),
          ...spread(-0.6, 0.6, 5).map((x) => box([0.12, 0.02, 0.12], [x, y + 0.017, 0.15])),
        ]),
      ],
    },
    {
      id: "heaters", name: "Heaters and air circulation", system: "Process", role: "primary",
      fn: "Heater banks and a big blower keep every board at 125 C for the whole burn-in. Over-temperature alarms come from here.",
      pos: [0, 0.2, -0.5], explode: [0, 0.2, -0.9],
      shapes: [
        ...spread(0.2, 1.6, 6).map((y) => cyl(0.015, 1.6, [0, y, 0], { rot: along("x") })),
        ...[-0.6, 0.6].flatMap((x) => pipe([[x, 0.1, 0.02], [x, 1.7, 0.02]], 0.01)),
        ...fan(0.25, [0, 1.85, 0.1], "y"), box([0.6, 0.2, 0.3], [0, 1.85, 0.0]),
      ],
    },
    {
      id: "drivers", name: "Driver and power boards", system: "Test", role: "none",
      fn: "Apply bias voltage and test patterns to every unit and log which sockets fail.",
      pos: [0, 0.2, -0.36], explode: [0, 0.1, -0.55],
      shapes: spread(0.15, 1.5, 8).flatMap((y) => [box([1.5, 0.08, 0.04], [0, y + 0.04, 0]), ...spread(-0.6, 0.6, 4).map((x) => box([0.1, 0.05, 0.02], [x, y + 0.04, 0.03]))]),
    },
    {
      id: "temp_ctrl", name: "Temperature controller", system: "Control", role: "none",
      fn: "PID controller with independent over-temperature cut-off that protects the units.",
      pos: [-0.6, 1.62, 0.64], explode: [-0.4, 0.3, 0.6],
      shapes: [box([0.2, 0.14, 0.04]), box([0.14, 0.05, 0.005], [0, 0.03, 0.022]), ...[-0.05, 0, 0.05].map((x) => cyl(0.008, 0.01, [x, -0.04, 0.025], { rot: along("z") }))],
    },
    {
      id: "chiller", name: "Cooling blower and exhaust", system: "Utilities", role: "none",
      fn: "Cools the chamber down fast at the end of the cycle and vents hot air to the duct.",
      pos: [0.4, BH + 0.12, -0.2], explode: [0.2, 0.6, -0.3],
      shapes: [box([0.5, 0.25, 0.5], [0, 0.125, 0]), ...fan(0.15, [0, 0.251, 0], "y"), ...pipe([[-0.4, 0.15, 0], [-0.4, 0.6, 0]], 0.1), ...pipe([[-0.25, 0.15, 0], [-0.4, 0.15, 0]], 0.08)],
    },
  ],
};

export const VISION_INSPECTION: ModelDef = {
  title: "Vision inspection", category: "Test",
  layout: { w: 1.4, d: 1.0, h: 0.8, tower: [-0.6, 0.84, -0.4], hmi: [0.55, 1.15, 0.55], scanner: [-0.5, 0.95, 0.5], estop: [-0.2, 0.62, 0.516] },
  parts: [
    {
      id: "gantry", name: "Inspection gantry", system: "Motion", role: "none",
      fn: "Moves the camera head over each tray pocket.",
      pos: [0, 1.35, -0.05], explode: [0, 0.55, -0.35],
      shapes: [box([1.1, 0.07, 0.1]), box([0.06, 0.5, 0.06], [-0.52, -0.25, 0]), box([0.06, 0.5, 0.06], [0.52, -0.25, 0]), ...rail(1.0, [0, 0.045, 0.03], "x", [0]), ...motor([0.58, 0.04, 0], "x", 0.03, 0.08)],
    },
    {
      id: "head_3d", name: "3D inspection head", system: "Vision", role: "primary",
      fn: "Laser-line and stereo cameras that measure lead coplanarity, package cracks and mark quality.",
      pos: [0, 1.15, 0.02], explode: [0, 0.5, 0.25],
      shapes: [box([0.2, 0.18, 0.14]), ...[-0.06, 0.06].map((x) => cyl(0.025, 0.1, [x, -0.12, 0], { rTop: 0.03 })), box([0.05, 0.04, 0.08], [0, -0.1, 0.05]), ...pipe([[0, 0.09, 0], [0, 0.2, 0], [0.4, 0.2, 0]], 0.012)],
    },
    {
      id: "lighting", name: "Dome and ring lights", system: "Vision", role: "none",
      fn: "Diffuse and low-angle LED light so scratches and cracks show up in the image.",
      pos: [0, 0.98, 0.02], explode: [0, 0.3, 0.4],
      shapes: [ring(0.12, 0.012, [0, 0, 0], [X, 0, 0]), ring(0.08, 0.01, [0, 0.05, 0], [X, 0, 0]), cyl(0.1, 0.06, [0, 0.03, 0], { rTop: 0.06 })],
    },
    {
      id: "conveyor", name: "Tray conveyor", system: "Material handling", role: "work_area",
      fn: "Carries JEDEC trays of units under the camera. The lot being inspected is here.",
      pos: [0, 0.86, 0.02], explode: [0, 0.05, 0.6],
      shapes: [
        box([1.25, 0.03, 0.34]), ...[-0.62, 0.62].map((x) => cyl(0.025, 0.34, [x, 0, 0], { rot: along("z") })),
        ...[-0.35, 0, 0.35].flatMap((x) => [box([0.3, 0.02, 0.3], [x, 0.025, 0]), ...spread(-0.1, 0.1, 3).flatMap((dx) => spread(-0.1, 0.1, 3).map((dz) => box([0.05, 0.006, 0.05], [x + dx, 0.038, dz])))]),
        ...motor([0.62, -0.05, 0.22], "z", 0.025, 0.07),
      ],
    },
    {
      id: "stacker", name: "Tray stackers (in / out)", system: "Material handling", role: "none",
      fn: "Stacks of full and inspected trays at both ends of the conveyor.",
      pos: [0, 1.0, 0.3], explode: [0, 0.2, 0.9],
      shapes: [-0.55, 0.55].flatMap((x) => [...spread(-0.1, 0.1, 6).map((y) => box([0.3, 0.02, 0.3], [x, y, 0])), box([0.02, 0.3, 0.02], [x - 0.16, 0, -0.16]), box([0.02, 0.3, 0.02], [x + 0.16, 0, -0.16])]),
    },
    {
      id: "reject", name: "Reject sorter and bin", system: "Material handling", role: "none",
      fn: "Picks failed units out of the tray and drops them in the reject bin by defect type.",
      pos: [0.35, 1.05, -0.3], explode: [0.45, 0.3, -0.4],
      shapes: [box([0.08, 0.15, 0.08]), cyl(0.01, 0.08, [0, -0.11, 0], { rTop: 0.005 }), box([0.22, 0.12, 0.15], [0, -0.2, -0.05])],
    },
  ],
};

export const TAPE_REEL: ModelDef = {
  title: "Tape and reel", category: "Packing",
  layout: { w: 1.3, d: 0.9, h: 0.8, tower: [-0.55, 0.84, -0.35], hmi: [0.5, 1.1, 0.5], scanner: [-0.45, 0.95, 0.45], estop: [-0.2, 0.6, 0.466] },
  parts: [
    {
      id: "turret", name: "Turret pick head", system: "Process", role: "primary",
      fn: "Rotating head with 12 vacuum nozzles that pick units and place each into a tape pocket. Pick errors stop the tool here.",
      pos: [-0.1, 1.15, -0.05], explode: [0, 0.5, -0.2],
      shapes: [cyl(0.16, 0.05, [0, 0, 0], { seg: 36 }), ...spread(0, Math.PI * (11 / 6), 12).map((a) => cyl(0.008, 0.08, [Math.cos(a) * 0.14, -0.06, Math.sin(a) * 0.14], { rTop: 0.004 })), ...motor([0, 0.1, 0], "y", 0.05, 0.12)],
    },
    {
      id: "input", name: "Bowl feeder and tube input", system: "Material handling", role: "none",
      fn: "Vibrates units into a single line and feeds them to the turret.",
      pos: [-0.45, 0.95, -0.15], explode: [-0.45, 0.25, -0.25],
      shapes: [cyl(0.16, 0.1, [0, 0, 0], { rTop: 0.18, seg: 32 }), ring(0.14, 0.008, [0, 0.03, 0], [X, 0, 0]), box([0.3, 0.02, 0.04], [0.25, 0.04, 0.05]), cyl(0.06, 0.12, [0, -0.11, 0])],
    },
    {
      id: "tape_track", name: "Carrier tape track", system: "Material handling", role: "work_area",
      fn: "Indexes the embossed carrier tape one pocket at a time under the turret. The lot being packed runs here.",
      pos: [0.1, 0.9, 0.1], explode: [0.1, 0.1, 0.5],
      shapes: [box([1.0, 0.02, 0.06]), ...spread(-0.45, 0.45, 19).map((x) => box([0.03, 0.006, 0.03], [x, 0.012, 0])), ...motor([0.52, -0.02, 0], "x", 0.025, 0.07), cyl(0.02, 0.07, [-0.2, 0.01, 0], { rot: along("z"), seg: 16 })],
    },
    {
      id: "supply_reel", name: "Carrier tape supply reel", system: "Material handling", role: "none",
      fn: "Holds the empty embossed carrier tape.",
      pos: [-0.5, 1.15, 0.38], explode: [-0.4, 0.3, 0.5],
      shapes: [cyl(0.17, 0.012, [0, 0, -0.02], { rot: along("z"), seg: 40 }), cyl(0.17, 0.012, [0, 0, 0.02], { rot: along("z"), seg: 40 }), cyl(0.05, 0.04, [0, 0, 0], { rot: along("z") }), cyl(0.012, 0.1, [0, 0, -0.06], { rot: along("z") })],
    },
    {
      id: "sealer", name: "Cover tape sealer", system: "Process", role: "none",
      fn: "Heat-seals the cover tape over the pockets so units cannot fall out.",
      pos: [0.25, 0.95, 0.1], explode: [0.3, 0.3, 0.4],
      shapes: [box([0.12, 0.06, 0.07]), box([0.1, 0.02, 0.05], [0, -0.04, 0]), cyl(0.06, 0.01, [0, 0.12, -0.03], { rot: along("z"), seg: 28 }), ...pipe([[0.06, 0.02, 0], [0.12, 0.02, 0], [0.12, 0.2, 0]], 0.005)],
    },
    {
      id: "take_up_reel", name: "Take-up reel", system: "Material handling", role: "none",
      fn: "Winds the sealed tape onto the 13 inch customer reel and counts the units.",
      pos: [0.5, 1.15, 0.38], explode: [0.45, 0.3, 0.5],
      shapes: [cyl(0.17, 0.012, [0, 0, -0.02], { rot: along("z"), seg: 40 }), cyl(0.17, 0.012, [0, 0, 0.02], { rot: along("z"), seg: 40 }), cyl(0.1, 0.04, [0, 0, 0], { rot: along("z"), seg: 32 }), ...motor([0, 0, -0.1], "z", 0.035, 0.1)],
    },
    {
      id: "camera", name: "Pocket inspection camera", system: "Vision", role: "none",
      fn: "Checks every unit is in its pocket the right way up before the tape is sealed.",
      pos: [0.05, 1.1, 0.1], explode: [0.1, 0.45, 0.35],
      shapes: [cyl(0.025, 0.14), box([0.06, 0.06, 0.06], [0, 0.1, 0]), ring(0.035, 0.005, [0, -0.08, 0], [X, 0, 0])],
    },
  ],
};

// ---- stocker: automated lot storage about 3 m high, 4 m long ---------------------------------------------------
const SW = 4.0, SD = 1.6, SHH = 3.0;
const shelfRack = (z: number): Shape[] => [
  ...spread(-1.85, 1.85, 7).map((x) => box([0.05, SHH - 0.15, 0.05], [x, (SHH - 0.15) / 2 + 0.08, z])),
  ...spread(0.45, 2.65, 5).map((y) => box([3.75, 0.03, 0.38], [0, y, z])),
];
const carriers = (z: number): Shape[] =>
  spread(0.45, 2.65, 5).flatMap((y, i) => spread(-1.55, 1.55, 6).filter((_, j) => (i * 5 + j) % 3 !== 1).map((x) => box([0.3, 0.26, 0.3], [x, y + 0.145, z])));

export const STOCKER: ModelDef = {
  title: "Stocker (automated lot storage)", category: "Material handling",
  layout: {
    w: SW, d: SD, h: SHH,
    base: [
      box([SW, SHH, SD], [0, SHH / 2 + 0.05, 0]), box([SW + 0.04, 0.05, SD + 0.04], [0, 0.025, 0]), box([SW + 0.06, 0.06, SD + 0.06], [0, SHH + 0.08, 0]),
      ...spread(-1.5, 1.5, 4).flatMap((x) => [box([0.012, SHH - 0.1, 0.012], [x, SHH / 2 + 0.05, SD / 2 + 0.006])]),
      box([0.9, 1.2, 0.012], [1.0, 1.0, SD / 2 + 0.008]),                                 // service window
    ],
    cab: { h: 1.8 },
    tower: [-1.8, SHH + 0.11, 0.6], hmi: [1.4, 1.25, 1.1], hmiRot: [0, 0, 0], hmiStand: true,
    scanner: [-0.6, 1.1, 1.0], estop: [1.75, 1.0, 0.82],
  },
  parts: [
    {
      id: "shelves", name: "Storage shelves", system: "Storage", role: "work_area",
      fn: "Two racks of shelves for lot boxes and magazines, each slot with a presence sensor. Waiting lots are stored here.",
      pos: [0, 0, 0], explode: [0, 0, 0],
      shapes: [...shelfRack(-0.55), ...shelfRack(0.55), ...carriers(-0.55), ...carriers(0.55)],
    },
    {
      id: "crane", name: "Stacker crane", system: "Motion", role: "primary",
      fn: "Robot that runs along the aisle, lifts and moves lot boxes between shelves and ports. Crane faults stop all storage moves.",
      pos: [-0.6, 0.12, 0], explode: [0, 0.25, 1.9],
      shapes: [
        box([0.12, 2.85, 0.14], [0, 1.45, 0]), box([0.5, 0.15, 0.3], [0, 0.07, 0]), box([0.3, 0.08, 0.2], [0, 2.9, 0]),
        box([0.34, 0.08, 0.3], [0, 1.5, 0]), box([0.25, 0.02, 0.35], [0, 1.47, 0.18]),     // carriage and fork
        ...motor([0.2, 0.15, 0.1], "z", 0.04, 0.12), ...motor([0, 2.95, 0.12], "z", 0.035, 0.1),
        ...[-0.18, 0.18].map((x) => cyl(0.05, 0.05, [x, 0.0, 0], { rot: along("z"), seg: 20 })),
      ],
    },
    {
      id: "crane_rails", name: "Crane rails", system: "Motion", role: "none",
      fn: "Floor rail and top guide rail the crane travels on, with end stops and a power rail.",
      pos: [0, 0, 0], explode: [0, -0.2, 1.3],
      shapes: [box([3.9, 0.06, 0.1], [0, 0.08, 0]), box([3.9, 0.06, 0.1], [0, SHH - 0.06, 0]), box([3.9, 0.04, 0.02], [0, 0.3, -0.1]), ...[-1.95, 1.95].map((x) => box([0.05, 0.2, 0.2], [x, 0.15, 0]))],
    },
    {
      id: "ports", name: "Load ports (in / out)", system: "Material handling", role: "none",
      fn: "Shelves at the front where operators or the overhead hoist drop off and pick up lots.",
      pos: [-0.6, 0.9, 0.95], explode: [0, 0, 0.6],
      shapes: [-0.5, 0.5].flatMap((x) => [box([0.6, 0.06, 0.4], [x, 0, 0]), box([0.6, 0.5, 0.02], [x, 0.3, -0.2]), box([0.32, 0.26, 0.32], [x, 0.17, 0]), ball(0.012, [x + 0.25, 0.05, 0.2])]),
    },
    {
      id: "oht", name: "Overhead hoist transport (OHT) rail", system: "Material handling", role: "none",
      fn: "Ceiling track for the hoist vehicles that bring lots between the stocker and the tools.",
      pos: [0, SHH + 0.7, 0.95], explode: [0, 0.6, 0.4],
      shapes: [
        box([6.0, 0.06, 0.2], [0, 0, 0]), ...spread(-2.6, 2.6, 4).map((x) => box([0.04, 0.6, 0.04], [x, 0.3, 0])),
        box([0.5, 0.3, 0.3], [-0.6, -0.2, 0]), box([0.3, 0.04, 0.3], [-0.6, -0.55, 0]), ...[-0.12, 0.12].map((x) => cyl(0.004, 0.2, [-0.6 + x, -0.45, 0])),
      ],
    },
    {
      id: "ffu", name: "Fan filter units", system: "Utilities", role: "none",
      fn: "HEPA fans on the roof keep clean air flowing down over the stored lots.",
      pos: [0, SHH + 0.12, 0], explode: [0, 0.45, 0],
      shapes: spread(-1.4, 1.4, 4).flatMap((x) => [box([0.6, 0.12, 0.6], [x, 0.06, 0]), ...fan(0.2, [x, 0.125, 0], "y")]),
    },
  ],
};

