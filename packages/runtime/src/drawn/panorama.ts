import { isDrawn, type Area, type GameSpec } from "@gen/spec";
import { areaTones } from "./look";
import { finish, picCanvas } from "./paint";
import { sceneOf } from "./sky";

export function drawnRings(spec: GameSpec, area: Area, quality: "low" | "high"): HTMLCanvasElement[] | null {
  if (!isDrawn(spec)) return null;
  const t = areaTones(spec, area);
  return sceneOf(spec, area).layers.slice(-3).map((l) => {
    const c = picCanvas(l.pic, quality === "high" ? 0.64 : 0.4);
    finish(c.getContext("2d")!, 0, 0, c.width, c.height, t, 0.35);
    return c;
  });
}
