/** Player per-tick entry: block state, regeneration, then the view's controller. */
import { Button, Flag } from "@gen/spec";
import type { Game } from "../game";
import { setFlag } from "../entity";
import { updateSidePlayer } from "./side";
import { updateTopPlayer } from "./top";
import { pct } from "../stats";

export function updatePlayer(g: Game): void {
  const e = g.player;
  const P = g.d.pl;
  if (!e.alive) return;
  e.t += g.dt;
  e.animT++;
  e.hurtT++;
  if (e.telegraphs.length) e.telegraphs.length = 0;

  // shield_block: hold Special.
  const blocking = g.has("shield_block") && g.held(Button.Special) && P.dashT <= 0 && P.pound === 0 && !P.climbing;
  P.blockT = blocking ? (P.blockT < 0 ? 0 : P.blockT + g.dt) : -1;
  setFlag(e, Flag.Shielded, blocking);

  // Regeneration: `regen` percent of max health per 10 seconds.
  const regen = pct(g.mods, "regen");
  if (regen > 0 && e.hp < e.maxHp) {
    P.regenAcc += (regen * e.maxHp * g.dt) / 10;
    if (P.regenAcc >= 1) {
      const n = Math.floor(P.regenAcc);
      P.regenAcc -= n;
      e.hp = Math.min(e.maxHp, e.hp + n);
      g.d.state.player.hp = e.hp;
    }
  }

  if (g.side) updateSidePlayer(g);
  else updateTopPlayer(g);
  setFlag(e, Flag.Grounded, g.side ? e.grounded : true);
  if (g.side) {
    // Hide the facing direction change while blocking so the shield stays put.
    if (!blocking) e.dir = e.facing > 0 ? 0 : Math.PI;
  }
}
