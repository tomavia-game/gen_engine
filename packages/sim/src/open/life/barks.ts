/**
 * Barks (Npc.barks, docs/FLESHOUT.md L1): a named character within LIFE.barkRange of the
 * player, with a clear line of sight, calls out the first bark whose conditions hold and
 * turns to face them; the same character speaks again at most every LIFE.barkEvery
 * seconds. Only while playing (never during a dialogue, a shop, an offer card or a
 * cutscene: the world does not tick then), and never over a line they are still saying.
 * Barks are flavour: they never carry an instruction the player needs.
 */
import { LIFE } from "@gen/spec";
import type { Game } from "../../game";
import { conditionsHold } from "../../logic";
import { MASK } from "../../world/grid";
import { life } from "./data";
import { face, say } from "./say";
import { around } from "./scan";

/** Checked every few ticks: barks are not frame-precise. */
const EVERY = 6;

export function tickBarks(g: Game): void {
  if (g.d.state.tick % EVERY !== 0) return;
  const p = g.player;
  if (!p.alive) return;
  const R = LIFE.barkRange;
  const now = g.d.playTime;
  for (const e of around(g, p.x, p.y, R)) {
    if (e.kind !== "npc" || !e.alive || e.gone || e.say) continue;
    const def = g.spec.npcs.find((n) => n.id === e.ref);
    if (!def?.barks?.length) continue;
    if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > R * R) continue;
    const d = life(g);
    const last = d.barked[e.ref];
    if (last !== undefined && now - last < LIFE.barkEvery) continue;
    if (!g.grid.los(e.x, e.y, p.x, p.y, MASK.projectile)) continue;
    const bark = def.barks.find((b) => conditionsHold(g, b.if));
    if (!bark) continue;
    d.barked[e.ref] = now;
    face(e, p.x, p.y);
    say(g, e, def.name, bark.text);
  }
}
