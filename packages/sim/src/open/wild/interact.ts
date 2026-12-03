/**
 * What the interact button does for V1, and the prompt that says so. Survival depth adds
 * no button: interact (when nothing else took it this tick: a door, a person, a station)
 * reels in the line, collects from a tame herd animal, feeds an animal the food it wants,
 * harvests a grown crop, plants a seed, or casts the rod, in that order. The same acts are
 * available to touch through the `act` UI command with the prompt's act id.
 */
import { NEEDS, type Item } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { definite } from "../../guide/words";
import { cellOf, cellX, cellY } from "../survival/layer";
import { creaturesNear } from "./creatures";
import { cropAt, cropStage, harvest, plant, plantCell } from "./crops";
import { creatureDef, wd } from "./data";
import { cast, reel, rodHeld, waterAhead } from "./fishing";
import { canCollect, collect, feed, feedsNeeded, tamable } from "./tame";

export interface Prompt {
  act: "reel" | "collect" | "feed" | "harvest" | "plant" | "cast";
  label: string;
  x: number;
  y: number;
  entity?: number;
  /** For plant and harvest: the cell; for plant: the seed. */
  cell?: number;
  seed?: string;
}

const itemName = (g: Game, id: string) => g.spec.items.find((i) => i.id === id)?.name ?? id;

/** What interact would do here now, or null. */
export function promptHere(g: Game): Prompt | null {
  if (!g.area.open || !g.player.alive) return null;
  const d = wd(g);
  const p = g.player;
  if (d.line) {
    return { act: "reel", label: d.line.state === "bite" ? "{interact} Reel it in now!" : "{interact} Reel in", x: d.line.x, y: d.line.y };
  }
  const inv = g.d.state.player.inventory;
  const near = creaturesNear(g, NEEDS.reach + 0.6);
  for (const e of near) {
    if (canCollect(g, e)) {
      const c = creatureDef(g, e.ref)!;
      return { act: "collect", label: `{interact} Collect ${itemName(g, c.gives)} from ${definite(c.name)}`, x: e.x, y: e.y, entity: e.id };
    }
  }
  for (const e of near) {
    const c = creatureDef(g, e.ref);
    if (!tamable(c, e) || !(inv[c.food]! > 0)) continue;
    const need = feedsNeeded(c);
    const had = e.ai.fed ?? 0;
    const count = need > 1 ? ` (${had} of ${need})` : "";
    return { act: "feed", label: `{interact} Feed ${definite(c.name)} ${itemName(g, c.food)}${count}`, x: e.x, y: e.y, entity: e.id };
  }
  const crop = grownCropNear(g);
  if (crop >= 0) {
    const b = cropAt(g, crop)!;
    return { act: "harvest", label: `{interact} Harvest ${definite(b.name)}`, x: cellX(g, crop) + 0.5, y: cellY(g, crop) + 0.5, cell: crop };
  }
  const seed = heldSeed(g);
  if (seed) {
    const cell = plantCell(g, seed);
    if (cell >= 0) return { act: "plant", label: `{interact} Plant ${seed.name}`, x: cellX(g, cell) + 0.5, y: cellY(g, cell) + 0.5, cell, seed: seed.id };
  }
  if (rodHeld(g).item) {
    const w = waterAhead(g);
    if (w) return { act: "cast", label: "{interact} Cast your line", x: w.x, y: w.y };
  }
  void p;
  return null;
}

/** The first seed held, in spec order. */
export function heldSeed(g: Game): Item | undefined {
  const inv = g.d.state.player.inventory;
  return g.spec.items.find((i) => i.kind === "seed" && inv[i.id]! > 0);
}

/** A grown crop within reach, the one most in front first; -1 for none. */
export function grownCropNear(g: Game): number {
  const p = g.player;
  const R = NEEDS.reach;
  let best = -1;
  let bs = Infinity;
  for (let y = Math.floor(p.y - R); y <= Math.floor(p.y + R); y++) {
    for (let x = Math.floor(p.x - R); x <= Math.floor(p.x + R); x++) {
      const cell = cellOf(g, x + 0.5, y + 0.5);
      if (cell < 0 || cropStage(g, cell) < NEEDS.growStages) continue;
      const dx = x + 0.5 - p.x;
      const dy = y + 0.5 - p.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > R) continue;
      const ahead = dx * Math.cos(p.dir) + dy * Math.sin(p.dir);
      const score = dist - 0.5 * ahead;
      if (score < bs) (bs = score), (best = cell);
    }
  }
  return best;
}

/** Do what the prompt says. Returns true when something happened. */
export function doPrompt(g: Game, pr: Prompt): boolean {
  switch (pr.act) {
    case "reel":
      return reel(g) !== "none";
    case "collect": {
      const e = g.get(pr.entity ?? -1) as Entity | undefined;
      return !!e && collect(g, e);
    }
    case "feed": {
      const e = g.get(pr.entity ?? -1) as Entity | undefined;
      if (!e) return false;
      const r = feed(g, e);
      return r === "fed" || r === "tamed";
    }
    case "harvest":
      return harvest(g, pr.cell ?? -1) !== "none";
    case "plant":
      return plant(g, pr.seed ?? "", pr.cell ?? -1) === "";
    case "cast":
      return cast(g) === "";
  }
}
