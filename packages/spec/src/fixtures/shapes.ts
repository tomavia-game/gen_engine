import { GameSpec } from "../spec";
import { applyShape } from "../shapePlan";
import { sideOf, type SpecInput } from "./shapes/base";
import { caseBell } from "./shapes/case_bell";
import { heistSalt } from "./shapes/heist_salt";

const ready = (s: SpecInput): GameSpec => applyShape(GameSpec.parse(s));

export const shapeFixtures = {
  case_top: () => ready(caseBell),
  case_side: () => ready(sideOf(caseBell)),
  heist_top: () => ready(heistSalt),
  heist_side: () => ready(sideOf(heistSalt)),
};
export type ShapeFixture = keyof typeof shapeFixtures;
