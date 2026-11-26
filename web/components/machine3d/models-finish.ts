// Finishing tools after molding: laser marking, tin plating (a long wet line), trim and form.
import { X, along, box, cornerBolts, cyl, door, fan, motor, pipe, rail, ring, spread, tank, vents, type Shape } from "./kit";
import type { ModelDef } from "./models-assembly";

export const LASER_MARKER: ModelDef = {
  title: "Laser marker", category: "Finishing",
  layout: { w: 1.4, d: 1.0, h: 0.8, tower: [-0.6, 0.84, -0.4], hmi: [0.55, 1.1, 0.55], scanner: [-0.5, 0.95, 0.5], estop: [-0.2, 0.62, 0.516] },
  parts: [
    {
      id: "enclosure", name: "Laser safety enclosure", system: "Safety", role: "none", shell: true,
      fn: "Class 1 light-tight cover with a filtered window. Opening the door shuts the laser off.",
      pos: [0, 0.84, 0], explode: [0, 0.95, 0],
      shapes: [box([1.38, 0.62, 0.95], [0, 0.31, 0]), box([0.6, 0.3, 0.01], [0, 0.32, 0.481]), box([0.12, 0.02, 0.03], [0, 0.1, 0.495])],
    },
    {
      id: "laser_source", name: "Fiber laser source", system: "Process", role: "primary",
      fn: "20 W pulsed fiber laser that burns the product code into the mold compound. Power drop or alarms stop the tool.",
      pos: [0.1, 1.3, -0.3], explode: [0.15, 0.6, -0.4],
      shapes: [box([0.55, 0.12, 0.3]), ...vents(3, 0.4, 0.03, [0, -0.03, 0.152], "z"), ...fan(0.04, [0.29, 0, 0], "x"), ...pipe([[-0.28, 0, 0], [-0.35, 0, 0], [-0.35, 0, 0.25], [-0.15, 0, 0.25]], 0.008)],
    },
    {
      id: "galvo", name: "Galvo scan head", system: "Process", role: "none",
      fn: "Two fast mirrors steer the beam to draw each character; the F-theta lens focuses it on the package.",
      pos: [-0.1, 1.22, -0.05], explode: [-0.15, 0.55, 0.05],
      shapes: [box([0.12, 0.1, 0.14]), cyl(0.04, 0.06, [0, -0.08, 0.02], { seg: 28 }), ring(0.042, 0.006, [0, -0.11, 0.02], [X, 0, 0]), box([0.03, 0.08, 0.2], [0, 0.0, -0.17])],
    },
    {
      id: "mark_track", name: "Strip marking track", system: "Material handling", role: "work_area",
      fn: "Moves molded strips under the scan head and holds them flat while they are marked.",
      pos: [0, 0.88, 0.05], explode: [0, 0.1, 0.45],
      shapes: [
        box([1.2, 0.02, 0.02], [0, 0, -0.06]), box([1.2, 0.02, 0.02], [0, 0, 0.06]),
        ...spread(-0.4, 0.4, 4).map((x) => box([0.22, 0.006, 0.1], [x, 0.005, 0])),
        ...motor([0.65, 0, 0], "x", 0.025, 0.08), box([0.25, 0.04, 0.16], [-0.1, -0.03, 0]),
      ],
    },
    {
      id: "camera", name: "Mark inspection camera", system: "Vision", role: "none",
      fn: "Reads back every mark (OCR) and rejects units with missing or unclear characters.",
      pos: [0.3, 1.15, 0.05], explode: [0.4, 0.45, 0.25],
      shapes: [cyl(0.03, 0.16), box([0.07, 0.07, 0.07], [0, 0.11, 0]), ring(0.045, 0.006, [0, -0.09, 0], [X, 0, 0])],
    },
    {
      id: "magazines", name: "Input / output magazines", system: "Material handling", role: "none",
      fn: "Feed molded strips into the marker and collect marked strips.",
      pos: [0, 1.0, 0.05], explode: [0, 0.25, 0.9],
      shapes: [-0.58, 0.58].flatMap((x) => [box([0.13, 0.3, 0.17], [x, 0, 0]), ...Array.from({ length: 9 }, (_, i) => box([0.12, 0.004, 0.16], [x, -0.12 + i * 0.03, 0]))]),
    },
    {
      id: "fume", name: "Fume extractor", system: "Utilities", role: "none",
      fn: "Sucks the smoke from marking through HEPA and carbon filters.",
      pos: [-0.95, 0, 0.1], explode: [-0.45, 0, 0.2],
      shapes: [box([0.35, 0.6, 0.4], [0, 0.3, 0]), ...vents(5, 0.25, 0.04, [0, 0.12, 0.202], "z"), ...pipe([[0, 0.6, 0], [0, 1.05, 0], [0.6, 1.05, 0], [0.6, 1.05, -0.1]], 0.03), ...[[-0.12, -0.15], [0.12, -0.15], [-0.12, 0.15], [0.12, 0.15]].map(([x, z]) => cyl(0.02, 0.03, [x, -0.015, z]))],
    },
    {
      id: "chiller", name: "Laser chiller", system: "Utilities", role: "none",
      fn: "Water cooling that keeps the laser diode at a stable temperature.",
      pos: [0.45, 0.35, -0.35], explode: [0.35, -0.15, -0.4],
      shapes: [box([0.3, 0.3, 0.2]), ...fan(0.07, [0, 0, 0.102]), ...pipe([[0.1, 0.15, 0], [0.1, 0.95, 0]], 0.008)],
    },
  ],
};

// ---- plating line: 6.6 m long, strips travel left to right through the tanks ----------------------------------
const PH = 0.5;                                                     // tank stand height
const tankAt = (x: number, len: number, h = 0.55): Shape[] => tank(len, 0.8, h, [x, 0, 0]);

export const PLATING_LINE: ModelDef = {
  title: "Plating line", category: "Finishing",
  layout: {
    w: 4.8, d: 1.2, h: PH,
    cab: { x: 1.75, z: -1.15, h: 1.6, out: [0, 0, -1] },
    tower: [2.25, PH, -0.5], hmi: [-1.0, 1.2, 0.95], hmiRot: [0, 0, 0], hmiStand: true,
    scanner: [-2.75, 1.05, 0.55], estop: [-1.6, 0.32, 0.616],
  },
  parts: [
    {
      id: "loader", name: "Strip loader", system: "Material handling", role: "none",
      fn: "Takes molded strips out of magazines and clips them onto the carrier belt.",
      pos: [-2.75, 0, 0], explode: [-0.6, 0, 0],
      shapes: [box([0.5, 0.9, 0.9], [0, 0.45, 0]), box([0.3, 0.35, 0.25], [0, 1.08, 0]), ...door(0.4, 0.6, [0, 0.45, 0.456]), ...motor([0.1, 1.0, 0.2], "x", 0.03, 0.08)],
    },
    {
      id: "pretreat", name: "Deflash and descale tanks", system: "Process", role: "none",
      fn: "Hot alkaline and acid baths that remove mold flash and oxide so the tin sticks.",
      pos: [-1.8, PH, 0], explode: [-0.3, 0.2, 0.9],
      shapes: [...tankAt(-0.3, 0.5), ...tankAt(0.3, 0.5), ...[-0.3, 0.3].flatMap((x) => [cyl(0.012, 0.5, [x, 0.25, -0.35], {}), cyl(0.012, 0.5, [x + 0.1, 0.25, -0.35])])],
    },
    {
      id: "rinse", name: "Cascade rinse tanks", system: "Process", role: "none",
      fn: "Three-step DI water rinse between chemical baths so they do not contaminate each other.",
      pos: [-0.85, PH, 0], explode: [0, 0.25, 1.05],
      shapes: [...[-0.18, 0, 0.18].flatMap((x, i) => tank(0.16, 0.8, 0.45 - i * 0.04, [x, 0, 0])), ...pipe([[0.18, 0.3, 0.42], [0.18, 0.3, 0.5], [-0.18, 0.3, 0.5]], 0.012)],
    },
    {
      id: "plating_cells", name: "Tin plating cells", system: "Process", role: "primary",
      fn: "Matte tin is plated onto the leads by DC current through titanium anode baskets. Thickness and current alarms stop the line here.",
      pos: [0, PH, 0], explode: [0.1, 0.35, 1.25],
      shapes: [
        ...tankAt(-0.35, 0.6, 0.6), ...tankAt(0.35, 0.6, 0.6),
        ...[-0.35, 0.35].flatMap((x) => [-0.28, 0.28].flatMap((z) => spread(-0.2, 0.2, 3).map((dx) => box([0.04, 0.45, 0.04], [x + dx, 0.37, z])))),
        ...[-0.35, 0.35].map((x) => box([0.62, 0.03, 0.05], [x, 0.66, -0.3])),            // anode bus bars
      ],
    },
    {
      id: "rinse2", name: "Neutralizer and hot rinse", system: "Process", role: "none",
      fn: "Stops the plating reaction and rinses the strips with hot DI water.",
      pos: [1.05, PH, 0], explode: [0.15, 0.25, 1.0],
      shapes: [...tankAt(-0.15, 0.25, 0.48), ...tankAt(0.15, 0.25, 0.48), cyl(0.015, 0.5, [0.15, 0.3, -0.3]), cyl(0.015, 0.5, [0.2, 0.3, -0.3])],
    },
    {
      id: "dryer", name: "Hot-air dryer", system: "Process", role: "none",
      fn: "Blows filtered hot air over the strips so no water spots stay on the leads.",
      pos: [1.75, PH, 0], explode: [0.3, 0.3, 0.9],
      shapes: [box([0.6, 0.75, 0.85], [0, 0.375, 0]), ...vents(6, 0.45, 0.05, [0, 0.15, 0.428], "z"), box([0.3, 0.25, 0.3], [0, 0.9, -0.15]), ...fan(0.1, [0, 0.9, 0.003], "z"), ...pipe([[0, 1.03, -0.15], [0, 1.4, -0.15]], 0.07)],
    },
    {
      id: "unloader", name: "Strip unloader", system: "Material handling", role: "none",
      fn: "Unclips plated strips from the belt and stacks them into output magazines.",
      pos: [2.75, 0, 0], explode: [0.6, 0, 0.3],
      shapes: [box([0.5, 0.9, 0.9], [0, 0.45, 0]), box([0.3, 0.35, 0.25], [0, 1.08, 0]), ...door(0.4, 0.6, [0, 0.45, 0.456], false)],
    },
    {
      id: "carrier", name: "Reel-to-reel strip carrier", system: "Material handling", role: "work_area",
      fn: "Stainless belt with spring clips that carries the strips through every tank. The lot being plated hangs here.",
      pos: [0, 1.35, 0], explode: [0, 0.7, 0.2],
      shapes: [
        box([5.4, 0.03, 0.06], [0, 0, 0]),
        box([5.4, 0.03, 0.06], [0, -0.12, 0]),
        ...[-2.72, 2.72].flatMap((x) => [cyl(0.075, 0.12, [x, -0.06, 0], { rot: along("z"), seg: 24 }), ring(0.075, 0.008, [x, -0.06, 0.07])]),
        ...spread(-2.4, 2.4, 25).map((x) => box([0.02, 0.32, 0.015], [x, -0.29, 0])),
        ...motor([2.72, -0.06, 0.16], "z", 0.045, 0.12),
        ...spread(-2.2, 2.2, 5).map((x) => box([0.06, 0.6, 0.06], [x, 0.3, -0.5])),        // support posts
        box([5.0, 0.05, 0.06], [0, 0.6, -0.5]),
      ],
    },
    {
      id: "exhaust", name: "Fume hoods and exhaust duct", system: "Utilities", role: "none",
      fn: "Pulls acid and tin fumes off the tanks to the scrubber on the roof.",
      pos: [0, 1.7, -0.25], explode: [0, 1.1, -0.4],
      shapes: [
        ...[-1.8, -0.85, 0, 1.05].map((x) => box([x === 0 ? 1.3 : 0.75, 0.12, 0.35], [x, 0, 0])),
        ...pipe([[-2.2, 0.35, 0], [2.0, 0.35, 0]], 0.11),
        ...[-1.8, -0.85, 0, 1.05].flatMap((x) => pipe([[x, 0.06, 0], [x, 0.35, 0]], 0.06)),
        ...pipe([[2.0, 0.35, 0], [2.0, 1.0, 0]], 0.13),
        ring(0.15, 0.015, [2.0, 1.0, 0], [X, 0, 0]),
      ],
    },
    {
      id: "rectifiers", name: "Plating rectifiers", system: "Power", role: "none",
      fn: "DC power supplies that set the plating current for each cell (current density decides tin thickness).",
      pos: [-0.3, 0, -1.05], explode: [0, 0, -0.6],
      shapes: [
        ...[-0.5, 0, 0.5].flatMap((x) => [box([0.42, 1.1, 0.4], [x, 0.55, 0]), ...vents(6, 0.3, 0.04, [x, 0.15, -0.202], "z"), box([0.2, 0.08, 0.005], [x, 0.9, -0.202]), ...fan(0.06, [x, 1.1, 0.0], "y")]),
        ...pipe([[-0.5, 1.1, 0.12], [-0.5, 1.3, 0.12], [-0.5, 1.3, 0.75]], 0.02),
        ...pipe([[0.5, 1.1, 0.12], [0.5, 1.3, 0.12], [0.5, 1.3, 0.75]], 0.02),
      ],
    },
    {
      id: "pumps", name: "Filter pumps and chemical dosing", system: "Utilities", role: "none",
      fn: "Circulate each bath through cartridge filters and top up tin and acid automatically.",
      pos: [-2.0, 0, -1.0], explode: [-0.3, 0, -0.6],
      shapes: [
        ...[-0.3, 0, 0.3].flatMap((x) => [cyl(0.08, 0.45, [x, 0.3, 0], { seg: 20 }), cyl(0.09, 0.04, [x, 0.54, 0], { seg: 20 }), ...motor([x, 0.08, 0.15], "z", 0.04, 0.12)]),
        box([0.2, 0.5, 0.2], [0.6, 0.25, 0]),
        ...pipe([[0.3, 0.5, 0], [0.3, 0.75, 0], [0.3, 0.75, 0.6]], 0.02),
        ...pipe([[-0.3, 0.5, 0], [-0.3, 0.8, 0], [-0.3, 0.8, 0.6]], 0.02),
      ],
    },
  ],
};

export const TRIM_FORM: ModelDef = {
  title: "Trim and form", category: "Finishing",
  layout: { w: 1.8, d: 1.1, h: 0.8, tower: [-0.8, 0.84, -0.45], hmi: [0.7, 1.15, 0.6], scanner: [-0.65, 0.95, 0.55], estop: [-0.35, 0.62, 0.566] },
  parts: [
    {
      id: "press", name: "Servo press", system: "Press", role: "primary",
      fn: "Servo-driven press that closes the die set up to 200 times a minute. Overload and jam alarms come from here.",
      pos: [0, 0.84, -0.05], explode: [0, 0.65, -0.1],
      shapes: [
        ...([[-0.32, -0.25], [0.32, -0.25], [-0.32, 0.25], [0.32, 0.25]] as [number, number][]).map(([x, z]) => cyl(0.03, 0.75, [x, 0.375, z])),
        box([0.8, 0.12, 0.65], [0, 0.8, 0]), ...cornerBolts(0.8, 0.65, 0.865, 0.06, 0.015),
        box([0.6, 0.08, 0.5], [0, 0.5, 0]),                                                 // ram
        ...motor([0, 1.0, 0], "y", 0.08, 0.25), box([0.25, 0.12, 0.18], [0.3, 0.92, 0]),
      ],
    },
    {
      id: "die_set", name: "Trim and form die set", system: "Process", role: "work_area",
      fn: "Punches cut the dam bars and bend the leads to shape in several stations. The lot being formed sits here.",
      pos: [0, 0.86, -0.05], explode: [0, 0.2, 0.6],
      shapes: [
        box([0.7, 0.08, 0.5]),
        ...spread(-0.25, 0.25, 5).map((x) => box([0.08, 0.06, 0.3], [x, 0.07, 0])),
        box([0.6, 0.06, 0.45], [0, 0.32, 0]),
        ...spread(-0.25, 0.25, 5).flatMap((x) => [-0.08, 0.08].map((z) => box([0.03, 0.1, 0.03], [x, 0.23, z]))),
        ...[-0.3, 0.3].flatMap((x) => [-0.2, 0.2].map((z) => cyl(0.015, 0.3, [x, 0.18, z]))),   // guide posts
      ],
    },
    {
      id: "feeder", name: "Strip feeder", system: "Material handling", role: "none",
      fn: "Pushes the plated strip into the die one pitch per stroke.",
      pos: [-0.65, 0.95, -0.05], explode: [-0.4, 0.2, 0.3],
      shapes: [box([0.4, 0.02, 0.02], [0, 0, -0.05]), box([0.4, 0.02, 0.02], [0, 0, 0.05]), ...rail(0.35, [0, -0.04, 0], "x", [0]), ...motor([-0.22, -0.04, 0], "x", 0.025, 0.07), box([0.14, 0.3, 0.17], [-0.15, 0.05, 0.25])],
    },
    {
      id: "output", name: "Unit output tubes", system: "Material handling", role: "none",
      fn: "Singulated units slide into anti-static tubes or trays for test.",
      pos: [0.65, 0.95, 0.1], explode: [0.45, 0.2, 0.35],
      shapes: [...spread(-0.12, 0.12, 5).map((z) => cyl(0.012, 0.5, [0.1, 0, z], { rot: [0, 0, X - 0.25] })), box([0.25, 0.04, 0.35], [-0.1, -0.06, 0])],
    },
    {
      id: "scrap", name: "Scrap chute and bin", system: "Material handling", role: "none",
      fn: "Collects the cut dam bars and frame scrap under the die.",
      pos: [0, 0.3, 0.25], explode: [0, -0.15, 0.6],
      shapes: [box([0.4, 0.3, 0.3]), box([0.3, 0.25, 0.08], [0, 0.35, -0.1], [0.5, 0, 0])],
    },
    {
      id: "camera", name: "Lead inspection camera", system: "Vision", role: "none",
      fn: "Checks lead coplanarity, pitch and burrs on every unit after forming.",
      pos: [0.45, 1.25, 0.1], explode: [0.5, 0.55, 0.3],
      shapes: [cyl(0.03, 0.16), box([0.07, 0.07, 0.07], [0, 0.11, 0]), ring(0.045, 0.006, [0, -0.09, 0], [X, 0, 0])],
    },
    {
      id: "light_curtain", name: "Safety light curtain", system: "Safety", role: "none",
      fn: "Infrared beams across the die opening; the press stops if a hand breaks them.",
      pos: [0, 0.84, 0.36], explode: [0, 0.1, 0.55],
      shapes: [box([0.03, 0.6, 0.03], [-0.42, 0.3, 0]), box([0.03, 0.6, 0.03], [0.42, 0.3, 0]), ...spread(0.06, 0.54, 9).map((y) => cyl(0.002, 0.82, [0, y, 0], { rot: along("x"), seg: 6 }))],
    },
  ],
};

