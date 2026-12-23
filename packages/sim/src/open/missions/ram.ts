import { MISSION } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { damageVehicle, playerVehicle } from "../vehicles";
import type { StageData } from "./data";

const TOUCH = 0.35;

export function ramChased(g: Game, s: StageData, targets: readonly Entity[]): void {
  const me = playerVehicle(g);
  const was = s.c.ramClose ?? 0;
  s.c.ramClose = 0;
  if (!me) return;
  for (const e of targets) {
    if (e.kind !== "vehicle" || e.hp <= 0) continue;
    const dx = e.x - me.x;
    const dy = e.y - me.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    const closing = ((me.vx - e.vx) * dx + (me.vy - e.vy) * dy) / d;
    const mine = (me.vx * dx + me.vy * dy) / d;
    const reach = (Math.max(me.w, me.h) + Math.max(e.w, e.h)) / 2 + TOUCH;
    const touch = Math.abs(dx) <= reach && Math.abs(dy) <= reach;
    if (!touch) {
      if (d < reach * 4) s.c.ramClose = Math.max(s.c.ramClose ?? 0, Math.min(closing, mine));
      continue;
    }
    const now = g.d.state.tick;
    if (was < MISSION.chaseRamSpeed || now - (s.c.ramT ?? -1e9) < MISSION.chaseRamGap * 60) continue;
    s.c.ramT = now;
    s.c.rams = (s.c.rams ?? 0) + 1;
    damageVehicle(g, e, Math.ceil(e.maxHp / MISSION.chaseRams), me.id);
    return;
  }
}
