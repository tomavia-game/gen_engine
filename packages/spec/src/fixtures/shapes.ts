import { GameSpec } from "../spec";
import { applyShape } from "../shapePlan";
import { sideOf, type SpecInput } from "./shapes/base";
import { caseBell } from "./shapes/case_bell";

const ready = (s: SpecInput): GameSpec => applyShape(GameSpec.parse(s));

export const shapeFixtures = {
  case_top: () => ready(caseBell),
  case_side: () => ready(sideOf(caseBell)),
};
export type ShapeFixture = keyof typeof shapeFixtures;
