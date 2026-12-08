/**
 * Survival depth as an OpenSystem (order 32, after survival's block layer): needs, food,
 * animals and taming, crops, fishing. Every hook is a no-op for games that use none of
 * it (no `open.needs`, no `creatures`, no food, seed or rod items), so they play exactly
 * as before.
 */
import { Button, Flag, type NeedsView, type UiCommand } from "@gen/spec";
import { hasFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import type { OpenSystem } from "../systems";
import { tickHunting, tickSpawner, updateWild } from "./creatures";
import { cropsView, tickCrops } from "./crops";
import { hasWild, indexCreatures, migrateWild, wcache, wd, wildSpec } from "./data";
import { tickFishing } from "./fishing";
import { doPrompt, promptHere } from "./interact";
import { eat, injectNeeds, tickNeeds } from "./needs";
import { stableSteeds, streamTame, updateTame } from "./tame";

const views = new WeakMap<Game, NeedsView>();

export const wildSystem: OpenSystem = {
  id: "wild",
  order: 32,

  load(g) {
    if (!hasWild(g)) return;
    migrateWild(wd(g));
  },

  entity(g, e: Entity) {
    if (e.kind !== "creature") return false;
    if (e.ai.tame) updateTame(g, e);
    else updateWild(g, e);
    return true;
  },

  active(_g, e) {
    // A pet keeps up with the player wherever they go.
    return e.kind === "creature" && !!e.ai.tame && hasFlag(e, Flag.Ally);
  },

  world(g) {
    if (!hasWild(g)) return;
    indexCreatures(g);
    tickNeeds(g);
    tickSpawner(g);
    streamTame(g);
    stableSteeds(g);
    tickHunting(g);
    tickCrops(g);
    tickFishing(g);
    // Interact, when nothing before took it this tick (a door, a person, a station, a vehicle).
    const P = g.d.pl;
    if (g.pressed(Button.Interact) && P.interactBuf > 0) {
      const pr = promptHere(g);
      if (pr && doPrompt(g, pr)) P.interactBuf = 0;
    }
  },

  sync(g) {
    const v = g.d.state.open;
    if (!v) return;
    if (!hasWild(g)) return;
    const w = wildSpec(g.spec);
    const d = wd(g);
    let nv = views.get(g);
    if (!nv) views.set(g, (nv = {}));
    if (w.hunger) nv.hunger = Math.round(d.hunger * 1000) / 1000;
    if (w.warmth) nv.warmth = Math.round(d.warmth * 1000) / 1000;
    const pr = g.d.state.mode === "playing" ? promptHere(g) : null;
    nv.prompt = pr ? { act: pr.act, label: pr.label, x: pr.x, y: pr.y, ...(pr.entity !== undefined ? { entity: pr.entity } : {}) } : null;
    nv.fishing = d.line ? { state: d.line.state, x: d.line.x, y: d.line.y } : null;
    nv.crops = cropsView(g, wcache(g).crops);
    v.needs = nv;
  },

  ui(g: Game, cmd: UiCommand) {
    if (!hasWild(g)) return false;
    if (cmd.type === "eat") {
      eat(g, cmd.item);
      return true;
    }
    if (cmd.type === "act" && g.d.state.mode === "playing") {
      const pr = promptHere(g);
      if (pr && pr.act === cmd.act) {
        doPrompt(g, pr);
        return true;
      }
    }
    return false;
  },

  inject(g, inj) {
    if (!hasWild(g)) return;
    if (inj.needs) injectNeeds(g, inj.needs);
  },
};
