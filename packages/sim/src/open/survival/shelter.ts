/**
 * Survival's shelters for the night (open/core/night.ts): placed beds and placed light
 * blocks are places to head for at dusk ("your bed", "your Torch"), and any bed or light
 * block (the world's own too) shelters the ground around it, as the spawn veto does.
 */
import { BLOCKS, OPEN_FAIR } from "@gen/spec";
import type { Game } from "../../game";
import type { Shelter, ShelterSource } from "../core/night";
import { hasSurvival, scache } from "./data";
import { blockAtCell, cellX, cellY, isPlaced, nearCell } from "./layer";

export const survivalShelters: ShelterSource = {
  list(g: Game): Shelter[] {
    if (!hasSurvival(g) || !g.area.open) return [];
    const k = scache(g);
    const out: Shelter[] = [];
    for (const cell of k.beds) out.push({ x: cellX(g, cell) + 0.5, y: cellY(g, cell) + 0.5, label: "your bed", home: false });
    for (const cell of k.lights) {
      if (!isPlaced(g, cell)) continue;
      const name = g.spec.items.find((i) => i.id === blockAtCell(g, cell)?.item)?.name ?? blockAtCell(g, cell)?.name ?? "light";
      out.push({ x: cellX(g, cell) + 0.5, y: cellY(g, cell) + 0.5, label: `your ${name}`, home: false });
    }
    return out;
  },
  covers(g: Game, x: number, y: number): boolean {
    if (!hasSurvival(g) || !g.area.open) return false;
    const k = scache(g);
    return nearCell(g, k.beds, x, y, OPEN_FAIR.safeRadius) || nearCell(g, k.lights, x, y, BLOCKS.lightRadius);
  },
};
