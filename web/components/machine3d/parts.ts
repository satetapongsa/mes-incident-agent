// Machine model registry: equipment type (Oracle equipment.eq_type) -> blueprint 3D model.
// Every model = the parts every tool has (kit.common) + the parts of its own process.
import { common, type MachineModel } from "./kit";
import { DICING_SAW, DIE_ATTACH, MOLD_PRESS, WIRE_BONDER, type ModelDef } from "./models-assembly";
import { LASER_MARKER, PLATING_LINE, TRIM_FORM } from "./models-finish";
import { BURN_IN_OVEN, FINAL_TESTER, STOCKER, TAPE_REEL, VISION_INSPECTION, WAFER_PROBER } from "./models-test";

export type { MachineModel, Part, Role, Shape, Vec3 } from "./kit";

const BY_TYPE: Record<string, ModelDef> = {
  "Dicing Saw": DICING_SAW,
  "Die Attach": DIE_ATTACH,
  "Wire Bonder": WIRE_BONDER,
  "Mold Press": MOLD_PRESS,
  "Laser Marker": LASER_MARKER,
  "Plating Line": PLATING_LINE,
  "Trim and Form": TRIM_FORM,
  "Wafer Prober": WAFER_PROBER,
  "Final Tester": FINAL_TESTER,
  "Burn-in Oven": BURN_IN_OVEN,
  "Vision Inspection": VISION_INSPECTION,
  "Tape and Reel": TAPE_REEL,
  "Stocker": STOCKER,
};

/** Process stages in flow order, for grouping machines on the shop floor page. */
export const CATEGORY_ORDER = ["Wafer prep", "Wafer test", "Assembly", "Finishing", "Test", "Packing", "Material handling", "Other"];

export function categoryOf(eqType: string) {
  return BY_TYPE[eqType]?.category ?? "Other";
}

export function machineModel(eqType: string): MachineModel {
  const def = BY_TYPE[eqType];
  if (!def) return { type: eqType, title: "Generic tool", category: "Other", parts: common({ w: 1.6, d: 1.1, h: 0.75, tower: [-0.7, 0.79, -0.45], hmi: [0.6, 1.05, 0.6], scanner: [-0.55, 0.9, 0.55], estop: [-0.3, 0.62, 0.566] }) };
  return { type: eqType, title: def.title, category: def.category, parts: [...common(def.layout), ...def.parts] };
}
