import { BLOCKS, Button, OPEN_FAIR, Tile, type UiCommand } from "@gen/spec";
import type { Game } from "../../game";
import { plural } from "../../guide/words";
import { isDark } from "../core";
import type { OpenSystem } from "../systems";
import { buildView, setBuild, tickBuild } from "./build";
import { anyCraftable, craft, itemName, learnRecipe, recipeViews, stationsNear } from "./crafting";
import { blockTable, hasSurvival, migrateSurvival, resetSurvivalCache, scache, sv } from "./data";
import { applyEdits, blockIdxAt, cellOf, editsView, nearCell, setCell, worldCellsOf } from "./layer";
import { tickMining } from "./mining";
import { indexObjects, storageMove, streamObjects } from "./objects";

export function survivalVeto(g: Game, x: number, y: number): boolean {
  if (!hasSurvival(g) || !g.area.open) return false;
  const k = scache(g);
  if (nearCell(g, k.beds, x, y, OPEN_FAIR.safeRadius)) return true;
  return isDark(g) && nearCell(g, k.lights, x, y, BLOCKS.lightRadius);
}

export const survivalSystem: OpenSystem = {
  id: "survival",
  order: 30,

  load(g, fromSave) {
    if (!hasSurvival(g)) return;
    const d = sv(g);
    migrateSurvival(d);
    const k = resetSurvivalCache(g);
    applyEdits(g, k);
    if (fromSave) indexObjects(g, k);
    else {
      d.objT = 0;
      streamObjects(g);
    }
  },

  modes(g) {
    if (hasSurvival(g) && g.d.state.mode === "playing" && sv(g).box >= 0) sv(g).box = -1;
  },

  prePlayer(g) {
    if (hasSurvival(g)) tickBuild(g);
    return false;
  },

  world(g) {
    if (!hasSurvival(g)) return;
    tickMining(g);
    streamObjects(g);
    const P = g.d.pl;
    if (g.pressed(Button.Interact) && P.interactBuf > 0 && stationsNear(g, scache(g).near).size) {
      P.interactBuf = 0;
      const s = g.d.state;
      s.mode = "menu";
      if (s.open) s.open.menu = "craft";
    }
    if (g.d.state.tick % 30 === 0 && !g.d.hints.includes("craft")) {
      const r = anyCraftable(g);
      if (r) g.hint("craft", `You can make ${plural(itemName(g, r.item))} now. Open crafting with {craft}.`);
    }
  },

  sync(g) {
    if (!hasSurvival(g)) return;
    const v = g.d.state.open;
    if (!v) return;
    const d = sv(g);
    const k = scache(g);
    v.build = buildView(g, v.build);
    v.recipes = recipeViews(g, k.recipeViews);
    v.edits.rev = d.rev;
    v.edits.cells = editsView(g);
    v.storage = d.box >= 0 && g.d.state.mode === "menu" ? (d.boxes[d.box] ?? {}) : null;
  },

  ui(g: Game, cmd: UiCommand) {
    if (!hasSurvival(g)) return false;
    switch (cmd.type) {
      case "craft":
        craft(g, cmd.recipe, cmd.n);
        return true;
      case "build":
        setBuild(g, cmd.item);
        return true;
      case "storage":
        storageMove(g, cmd.item, cmd.n);
        return true;
      default:
        return false;
    }
  },

  inject(g, inj) {
    if (!hasSurvival(g)) return;
    for (const id of inj.recipes ?? []) learnRecipe(g, id, true);
    if (inj.seals?.length && g.area.open) {
      const ids = blockTable(g).ids;
      for (const id of inj.seals) {
        const idx = ids.indexOf(id);
        if (idx <= 0 || g.spec.blocks?.find((b) => b.id === id)?.kind !== "seal") continue;
        for (const cell of worldCellsOf(g, idx)) if (blockIdxAt(g, cell) === idx) setCell(g, cell, Tile.Empty, 0);
      }
    }
  },

  blockAt(g, x, y) {
    if (!g.area?.open) return "";
    return blockTable(g).ids[blockIdxAt(g, cellOf(g, x, y))] ?? "";
  },
};
