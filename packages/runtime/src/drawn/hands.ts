import { isDrawn, type DrawingToken, type GameSpec } from "@gen/spec";
import { drawFallback, gradeOf, sink, tonesOf } from "@gen/design";
import { hex } from "../assets/color";

export interface HandColours {
  skin: number;
  sleeve: number;
  cuff: number;
  metal: number;
  dark: number;
  wood: number;
}

export function drawnHands(spec: GameSpec): HandColours | null {
  if (!isDrawn(spec)) return null;
  const t = tonesOf(spec), own = drawFallback("player", spec)?.colors ?? {};
  const shade = (tok: DrawingToken, plain: string, by = 0) => hex(gradeOf(t, own[tok] ?? plain, tok, by));
  const cloth = own.cloth ?? "#4f4a42";
  return { skin: shade("skin", "#b98a68"), sleeve: hex(gradeOf(t, cloth, "cloth")), cuff: hex(gradeOf(t, sink(cloth, 0.4), "cloth")), metal: hex(gradeOf(t, "#6f757a", "metal", -0.2)), dark: hex(gradeOf(t, "#24262a", "dark")), wood: hex(gradeOf(t, "#6d4c33", "wood")) };
}
