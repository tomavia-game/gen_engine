import { GameSpec } from "../spec";
import { applyShape } from "../shapePlan";
import { holdBeacon } from "./shapes/hold_beacon";
import { sideOf, type SpecInput } from "./shapes/base";
import { caseBell } from "./shapes/case_bell";
import { clockDam } from "./shapes/clock_dam";
import { clockPowder } from "./shapes/clock_powder";
import { heistSalt } from "./shapes/heist_salt";

const ready = (s: SpecInput): GameSpec => applyShape(GameSpec.parse(s));

export const shapeFixtures = {
  case_top: () => ready(caseBell),
  case_side: () => ready(sideOf(caseBell)),
  clock_top: () => ready(clockDam),
  clock_side: () => ready(sideOf(clockDam)),
  loop_top: () => ready(clockPowder),
  loop_side: () => ready(sideOf(clockPowder)),
  hold_top: () => ready(holdBeacon),
  hold_side: () => ready(sideOf(holdBeacon)),
  heist_top: () => ready(heistSalt),
  heist_side: () => ready(sideOf(heistSalt)),
};
export type ShapeFixture = keyof typeof shapeFixtures;
