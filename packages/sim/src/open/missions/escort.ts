/**
 * Escorts: the NPC an escort objective names follows the player on foot (or rides along
 * in the player's vehicle), waits when the player is far ahead, and can be hurt by
 * hostile bodies and shots, so `npc_dies` can fail the stage. The NPC is the world spawn
 * of that NPC, pinned live for the stage (its start point is kept for a retry).
 */
import { Flag, MISSION, TOP, type Objective } from "@gen/spec";
import { setFlag, Team, type Entity } from "../../entity";
import type { Game } from "../../game";
import { steer } from "../../ai/helpers";
import { MASK } from "../../world/grid";
import { moveBody } from "../../world/collide";
import { ensureLive, pin, unpin } from "../core";
import type { StageData } from "./data";
import { missionDeps } from "./deps";
import { destination } from "./places";

const PIN = "missions";
/** A rider climbs in when the vehicle is this close. */
const BOARD = 6;

/** The live escort entity, brought in and pinned when it is a world spawn of this area. */
export function escortEntity(g: Game, ref: string, bring: boolean): Entity | undefined {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "npc" && e.ref === ref && !e.gone) return e;
  if (!bring) return undefined;
  const sp = g.area.spawns.find((s) => s.kind === "npc" && s.ref === ref);
  return sp ? ensureLive(g, sp.uid, PIN) ?? undefined : undefined;
}

/** At stage start (and on retry): bring the escort in, give it health, remember where it stood. */
export function beginEscort(g: Game, s: StageData, o: Objective, retry: boolean): void {
  const e = escortEntity(g, o.ref, true);
  if (!e) return;
  pin(e, PIN);
  if (retry && s.escort) {
    e.x = s.escort.x;
    e.y = s.escort.y;
  } else s.escort = { x: e.x, y: e.y };
  e.alive = true;
  e.maxHp = e.hp = Math.max(1, g.player.maxHp * MISSION.escortHp);
  e.mask = MASK.walker;
  e.invulnT = 0;
  setFlag(e, Flag.Hidden, false);
  s.c.riding = 0;
}

export function endEscort(g: Game, o: Objective): void {
  const e = escortEntity(g, o.ref, false);
  if (!e) return;
  unpin(e);
  setFlag(e, Flag.Hidden, false);
  e.vx = e.vy = 0;
}

/** Per playing tick of an escort stage. */
export function tickEscort(g: Game, s: StageData, o: Objective): void {
  const e = escortEntity(g, o.ref, false);
  if (!e || !e.alive) return;
  if (!followOrRide(g, e, s.c, MISSION.escortFollow, MISSION.escortWait, g.moveSpeed || TOP.moveSpeed[2]!)) hurtEscort(g, e);
  const dest = destination(g, o);
  if (!dest || dest.area !== g.area.id || Math.hypot(e.x - dest.x, e.y - dest.y) > MISSION.arriveRadius + 1) return;
  // A mission stage asks for its act after it begins (acts.ts): taking someone somewhere means arriving with
  // them. A person who already stands there (their home is the destination, and they were not asked along)
  // is reached when the player gets there too, not the moment the stage begins (Milestone 2: "Escort Tam
  // Ashby to Mags' Bar" passed at once, Tam's place being the bar). Someone following arrives with the player.
  const p = g.player;
  if (s.c.since && Math.hypot(p.x - dest.x, p.y - dest.y) > MISSION.arriveRadius * 2 + MISSION.escortFollow) return;
  s.c.arrived = 1;
}

/**
 * Follow the player on foot, or ride along hidden in the vehicle they drive once it is
 * within BOARD tiles. Shared with L1 life (companions, the stranded street event):
 * `st.riding` is 1 while riding; on foot the follower walks toward the player while
 * farther than `near` and no farther than `far`, and stands otherwise. `board` false
 * keeps them on foot (no seat left). Returns true while riding.
 */
export function followOrRide(g: Game, e: Entity, st: { riding?: number }, near: number, far: number, speed: number, board = true): boolean {
  const p = g.player;
  const v = missionDeps().vehicle(g);
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  if (v && board && (st.riding || d <= BOARD)) {
    // Riding along: the follower travels with the player.
    st.riding = 1;
    setFlag(e, Flag.Hidden, true);
    e.x = p.x;
    e.y = p.y;
    e.vx = e.vy = 0;
    return true;
  }
  if (st.riding) {
    st.riding = 0;
    setFlag(e, Flag.Hidden, false);
    e.x = p.x + 1;
    e.y = p.y;
  }
  if (d > near && d <= far) {
    steer(e, g, p.x, p.y, speed);
    moveBody(g.grid, null, e, e.vx * g.dt, e.vy * g.dt);
  } else e.vx = e.vy = 0;
  return false;
}

/** Hostile bodies and shots that touch the escort hurt it; at 0 it dies (npc_dies fails the stage). */
function hurtEscort(g: Game, npc: Entity): void {
  if (hostileTouch(g, npc) <= 0 || npc.hp > 0) return;
  npc.hp = 0;
  npc.alive = false;
  npc.vx = npc.vy = 0;
  g.emit({ t: "death", id: npc.id, kind: "npc", ref: npc.ref, x: npc.x, y: npc.y });
}

/**
 * Hostile bodies and shots that touch a friendly walker hurt it (the player's own rules:
 * contact damage, then invulnerability for a moment). Returns the damage dealt, 0 for
 * none. Shared with L1 companions, who go down instead of dying.
 */
export function hostileTouch(g: Game, npc: Entity): number {
  if (npc.invulnT > 0) return 0;
  for (const e of g.d.state.entities as Entity[]) {
    if (e === npc || !e.alive || e.gone || e.team !== Team.Hostile || e.spawnT > 0) continue;
    const body = e.kind === "enemy" || e.kind === "boss";
    const shot = e.kind === "projectile";
    if (!body && !shot) continue;
    const dmg = shot ? e.proj?.dmg ?? 0 : e.dmg;
    if (dmg <= 0) continue;
    if (Math.abs(e.x - npc.x) > (e.w + npc.w) / 2 || Math.abs(e.y - npc.y) > (e.h + npc.h) / 2) continue;
    npc.hp -= dmg;
    npc.invulnT = TOP.hurtInvuln;
    npc.hurtT = 0;
    g.emit({ t: "hit", target: npc.id, source: e.id, dmg, x: npc.x, y: npc.y, crit: false, element: "none", killed: npc.hp <= 0 });
    if (shot) g.remove(e);
    return dmg;
  }
  return 0;
}
