import type { EntityView, GameSpec } from "@gen/spec";
import type { AssetLibrary, Visual } from "../assets/library";
import type { Frame3, TexBridge } from "../render3d/textures";
import type { Take } from "@gen/design";
import { Acting } from "./acting";
import type { DrawnRig, RigFrame } from "./frames";
import { DrawnLibrary } from "./library";

export const DRAWN_DEATH_S = 1.25;

export interface Card {
  f: Frame3;
  w: number;
  h: number;
}

export class CardActor {
  private act: Acting;
  private rig: DrawnRig | null = null;
  private armedWith = "";
  private of: Visual | null = null;
  private deadT = 0;
  weapon = "";

  constructor(id: number, private lib: AssetLibrary, private tex: TexBridge, private spec: GameSpec) {
    this.act = new Acting(id);
  }

  struck(combo: number, weapon: string): void {
    this.weapon = weapon;
    this.act.struck(combo);
  }

  private rigOf(e: EntityView, v: Visual): DrawnRig {
    if (this.rig && this.of === v && this.armedWith === this.weapon) return this.rig;
    this.of = v;
    this.armedWith = this.weapon;
    const other = e.kind === "player" && this.weapon && this.weapon !== this.spec.player.primary && this.lib instanceof DrawnLibrary ? this.lib.weapon(this.weapon) : null;
    return (this.rig = other ? v.rig!.armed(other) : v.rig!);
  }

  step(e: EntityView, v: Visual, dt: number, gone = false, fit = false, turn?: Take["turn"]): Card | null {
    if (!v.rig) return null;
    const rig = this.rigOf(e, v);
    this.deadT = gone || e.anim === "dead" ? this.deadT + dt : 0;
    return cardOf(this.tex, this.act.step(e, rig, "top", dt, gone ? this.deadT : -1, turn).frame, rig, v.scale * (e.scale || 1), fit ? e : null);
  }

  get stagger(): number {
    return this.deadT;
  }
}

export function cardOf(tex: TexBridge, r: RigFrame, rig: DrawnRig, scale: number, fit: { w: number; h: number } | null = null): Card | null {
  const f = tex.frame(r);
  if (!f) return null;
  if (fit) return { f, w: (Math.max(0.6, fit.w) * f.w) / (rig.drawing.w * r.unit), h: (Math.max(0.6, fit.h) * 0.9 * f.h) / (rig.drawing.h * r.unit) };
  const h = r.tiles * scale;
  return { f, w: (h * f.w) / f.h, h };
}
