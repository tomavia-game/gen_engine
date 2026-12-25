import { Flag, Phase } from "@gen/spec";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { fitPlayer } from "./fit";
import { paintPhase, phaseNow, phaseOf } from "./phase";
import { registerPower } from "./registry";
import type { PowerContext, PowerData } from "./types";

const TIED = new Set(["enemy", "pickup", "object", "npc"]);

function swap(c: PowerContext, on: boolean): boolean {
  const { g, d } = c;
  paintPhase(g, on);
  if (!fitPlayer(g, c.auto)) {
    paintPhase(g, !on);
    return false;
  }
  g.player.groundRef = 0;
  showPeople(g, d, on);
  return true;
}

function showPeople(g: Game, d: PowerData, on: boolean): void {
  if (!g.area.phase) return;
  const now = phaseNow(on);
  for (const e of g.d.state.entities as Entity[]) {
    if (!TIED.has(e.kind) || e.obj?.hidden) continue;
    const at = phaseOf(g, e);
    if (at === Phase.Both) continue;
    const away = at !== now;
    if (!away && (e.flags & Flag.Hidden) && e.kind === "enemy") e.spawnT = Math.max(e.spawnT, 0.6);
    setFlag(e, Flag.Hidden, away);
    if (away) e.telegraphs.length = 0;
  }
  void d;
}

registerPower({
  id: "world_swap",
  mode: "switch",
  on: (c) => swap(c, true),
  off: (c) => swap(c, false),
  settle(c) {
    paintPhase(c.g, c.d.on);
    fitPlayer(c.g, true);
    showPeople(c.g, c.d, c.d.on);
  },
  load(c) {
    paintPhase(c.g, c.d.on);
    showPeople(c.g, c.d, c.d.on);
  },
  frozen(g, d, e) {
    if (!g.area.phase || !TIED.has(e.kind)) return false;
    const at = phaseOf(g, e);
    if (at === Phase.Both) return false;
    const away = at !== phaseNow(d.on);
    if (away !== ((e.flags & Flag.Hidden) !== 0) && !e.obj?.hidden) setFlag(e, Flag.Hidden, away);
    return away;
  },
});
