import { DUEL_TUNING, Flag, t5, type Site } from "@gen/spec";
import { memory, spawnFrom } from "../../area";
import { setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { restoreObject } from "../../objects";
import { openArena } from "./duel";
import { siteKey } from "./state";

export const ofSite = (s: Site, e: Entity): boolean => e.uid.startsWith(`${s.id}:`);

export const siteFlags = (s: Site): string[] => [...new Set((s.spawns ?? []).flatMap((x) => (x.props?.flag ? [x.props.flag] : [])))];

export function spawnSite(g: Game, s: Site): void {
  for (const f of siteFlags(s)) delete g.d.state.flags[f];
  const mem = memory(g, g.area.id);
  for (const sp of s.spawns ?? []) {
    delete mem.objs[sp.uid];
    mem.gone = mem.gone.filter((u) => u !== sp.uid);
    const e = spawnFrom(g, sp, false);
    if (!e) continue;
    if (e.obj) e.obj.always = true;
    if (s.duel && e.kind === "enemy") guard(g, s, e);
  }
  if (s.duel) openArena(g, s);
}

function guard(g: Game, s: Site, e: Entity): void {
  const hit = Math.max(1, g.wstats[0]?.dmg ?? g.wstats[1]?.dmg ?? 10);
  e.hp = e.maxHp = Math.max(1, Math.round(hit * s.duel!.hp));
  e.ai.duel = siteKey(g.area, s);
  e.ai.speed = Math.min(e.ai.speed ?? 3, t5(DUEL_TUNING.speed, 3));
  setFlag(e, Flag.Shielded, true);
}

export function removeSite(g: Game, s: Site): void {
  for (const e of g.d.state.entities as Entity[]) if ((e.kind === "object" || e.kind === "enemy") && ofSite(s, e)) {
    if (e.kind === "object" || e.alive) g.remove(e);
    g.platforms = g.platforms.filter((p) => p !== e);
  }
  for (const f of siteFlags(s)) delete g.d.state.flags[f];
}

export function restoreSite(g: Game, s: Site): void {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "object" && ofSite(s, e)) restoreObject(g, e);
}
