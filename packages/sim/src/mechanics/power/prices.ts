import { POWER_PRICE_TUNING } from "@gen/spec";
import type { Entity } from "../../entity";
import { nearSite } from "./where";
import type { PowerContext } from "./types";

export function pay(c: PowerContext): void {
  const { g, d } = c;
  const p = g.player;
  switch (c.signature.price) {
    case "health": {
      const H = POWER_PRICE_TUNING.health;
      const cost = Math.max(1, Math.round(p.maxHp * H.share));
      if (p.hp - cost < p.maxHp * H.floor) return;
      p.hp -= cost;
      g.d.state.player.hp = p.hp;
      break;
    }
    case "noise": {
      const N = POWER_PRICE_TUNING.noise;
      for (const e of g.d.state.entities as Entity[]) {
        if (e.kind !== "enemy" || !e.alive || Math.hypot(e.x - p.x, e.y - p.y) > N.radius) continue;
        e.ai.heard = g.d.playTime + N.seconds;
        e.ai.hearX = p.x;
        e.ai.hearY = p.y;
      }
      break;
    }
    case "dark": {
      const D = POWER_PRICE_TUNING.dark;
      d.dark = Math.min(1 - D.least, d.dark + D.step * (nearSite(g) ? 0.5 : 1));
      break;
    }
  }
}
