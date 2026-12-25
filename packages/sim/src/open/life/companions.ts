import { ENEMY_HP, Flag, LIFE, OPEN_FAIR, WEAPON_COOLDOWN, WEAPON_DAMAGE, t5, type Companion, type Weapon } from "@gen/spec";
import { setAnim, setFlag, type Entity } from "../../entity";
import type { Game } from "../../game";
import { damage } from "../../combat/damage";
import { spawnNpc } from "../../spawn";
import { weaponStats, type WeaponStats } from "../../stats";
import { MASK } from "../../world/grid";
import { moveBody } from "../../world/collide";
import { steer } from "../../ai/helpers";
import { ensureLive, onScreen, pin, unpin, walkable } from "../core";
import { missions, stageDef } from "../missions/data";
import { followOrRide, hostileTouch } from "../missions/escort";
import { refuses as npcRefuses } from "../../regard/state";
import { playerVehicle } from "../vehicles/player";
import { life, type CompanionRec } from "./data";
import { face, say } from "./say";
import { SAY, npcName } from "./texts";
import { around } from "./scan";

const PIN = "life";

export const companionDef = (g: Game, npc: string): Companion | undefined => g.spec.open?.life?.companions.find((c) => c.npc === npc);
export const roleOf = (g: Game, npc: string): string => companionDef(g, npc)?.role ?? "fighter";

export function companionMaxHp(): number {
  return t5(ENEMY_HP, LIFE.companionHp);
}

export function isCompanion(g: Game, npc: string): boolean {
  return life(g).comps.some((c) => c.npc === npc);
}

export function hasCompanion(g: Game, npc: string): boolean {
  if (!g.spec.open) return false;
  const comps = g.d.ow?.life ? life(g).comps : [];
  return npc ? comps.some((c) => c.npc === npc) : comps.length > 0;
}

export function recruit(g: Game, npc: string): boolean {
  if (!g.spec.open || !g.spec.npcs.some((n) => n.id === npc)) return false;
  const d = life(g);
  if (d.comps.some((c) => c.npc === npc)) return false;
  if (d.comps.length >= 4) return false;
  if (npcRefuses(g, npc)) {
    g.emit({ t: "toast", text: `${npcName(g, npc)} will not come with you.` });
    return false;
  }
  const rec: CompanionRec = { npc, state: "follow", id: 0, hp: companionMaxHp(), downT: 0, cd: 0, wx: 0, wy: 0, lost: false };
  d.comps.push(rec);
  const e = resolve(g, rec);
  g.emit({ t: "companion", npc, state: "joined" });
  if (e) say(g, e, npcName(g, npc), SAY.join);
  return true;
}

export function dismiss(g: Game, npc: string): void {
  const d = life(g);
  for (let i = d.comps.length - 1; i >= 0; i--) {
    const rec = d.comps[i]!;
    if (npc && rec.npc !== npc) continue;
    d.comps.splice(i, 1);
    const e = entityOf(g, rec);
    if (e) {
      release(e);
      if (e.alive) say(g, e, npcName(g, rec.npc), SAY.dismiss);
      if (!e.uid) d.leftovers.push(e.id);
    }
    g.emit({ t: "companion", npc: rec.npc, state: "left" });
  }
}

function release(e: Entity): void {
  if (e.ai.owPin === PIN) unpin(e);
  setFlag(e, Flag.Ally, false);
  setFlag(e, Flag.Hidden, false);
  if (!e.alive) {
    e.alive = true;
    e.hp = e.maxHp;
  }
  e.vx = e.vy = 0;
  delete e.ai.lfComp;
}

export function order(g: Game, npc: string, state: "wait" | "follow"): void {
  const rec = life(g).comps.find((c) => c.npc === npc);
  if (!rec || rec.state === "down") return;
  rec.state = state;
  const e = entityOf(g, rec);
  if (state === "wait" && e) {
    rec.wx = e.x;
    rec.wy = e.y;
  }
  if (e) say(g, e, npcName(g, npc), state === "wait" ? SAY.wait : SAY.follow);
}

export function revive(g: Game, npc: string): void {
  const rec = life(g).comps.find((c) => c.npc === npc);
  if (!rec || rec.state !== "down") return;
  getUp(g, rec);
}

export function entityOf(g: Game, rec: CompanionRec): Entity | undefined {
  const e = rec.id ? g.get(rec.id) : undefined;
  return e && e.kind === "npc" && e.ref === rec.npc ? e : undefined;
}

function resolve(g: Game, rec: CompanionRec): Entity | undefined {
  if (!g.area.open) return undefined;
  let e = entityOf(g, rec);
  if (!e) {
    for (const x of g.d.state.entities as Entity[]) if (x.kind === "npc" && x.ref === rec.npc && !x.gone) e = x;
    if (!e) {
      const sp = g.area.spawns.find((s) => s.kind === "npc" && s.ref === rec.npc);
      e = (sp && ensureLive(g, sp.uid, PIN)) || spawnNpc(g, rec.npc, g.player.x, g.player.y) || undefined;
    }
    if (!e) return undefined;
    rec.id = e.id;
    const p = g.player;
    if (Math.hypot(e.x - p.x, e.y - p.y) > LIFE.regroup || !e.uid) rec.lost = true;
  }
  adopt(g, rec, e);
  return e;
}

function adopt(g: Game, rec: CompanionRec, e: Entity): void {
  if (!e.ai.owPin) pin(e, PIN);
  if (e.ai.lfComp === rec.npc && e.maxHp === companionMaxHp()) return;
  e.ai.lfComp = rec.npc;
  e.flags |= Flag.Ally;
  e.mask = MASK.walker;
  e.maxHp = companionMaxHp();
  if (rec.state === "down") {
    e.hp = 0;
    e.alive = false;
  } else e.hp = Math.max(1, Math.min(e.maxHp, rec.hp));
}

function regroupPoint(g: Game): { x: number; y: number } | null {
  const p = g.player;
  const r = OPEN_FAIR.view.foot + 3;
  const back = p.dir + Math.PI;
  for (let k = 0; k < 16; k++) {
    const a = back + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
    const x = p.x + Math.cos(a) * r;
    const y = p.y + Math.sin(a) * r;
    if (walkable(g, x, y) && !onScreen(g, x, y)) return { x, y };
  }
  return null;
}

const statsCache = new WeakMap<object, Map<string, WeaponStats | null>>();
function weaponOf(g: Game, npc: string): { ws: WeaponStats; ranged: boolean; id: string; kind: string } {
  const id = companionDef(g, npc)?.weapon ?? "";
  let m = statsCache.get(g.spec);
  if (!m) statsCache.set(g.spec, (m = new Map()));
  let ws = m.get(id);
  const w: Weapon | undefined = id ? g.spec.weapons.find((x) => x.id === id) : undefined;
  if (ws === undefined) {
    ws = w ? weaponStats(g.spec, w, {}, g.balance) : null;
    m.set(id, ws);
  }
  const kind = w?.kind ?? "melee_swing";
  const ranged = kind.startsWith("ranged") || kind === "auto_shot" || kind === "thrown_bomb";
  const bare: WeaponStats = { dmg: t5(WEAPON_DAMAGE, 1), cd: t5(WEAPON_COOLDOWN, 2), reach: 1.2, range: 1.2, speed: 0, kb: 2, count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false, element: "none", area: 1 };
  return { ws: ws ?? bare, ranged, id, kind };
}

function escorting(g: Game, npc: string): boolean {
  const active = missions(g).active;
  if (!active) return false;
  const q = g.d.quests.find((x) => x.id === active && x.state === "active");
  const st = q ? stageDef(g, q.id, q.stage) : undefined;
  return st?.objective.type === "escort" && st.objective.ref === npc;
}

function targetNear(g: Game, e: Entity, x: number, y: number, r: number): Entity | null {
  let best: Entity | null = null;
  let bd = r * r;
  for (const t of around(g, x, y, r)) {
    if ((t.kind !== "enemy" && t.kind !== "boss") || !t.alive || t.gone || t.spawnT > 0 || t.flags & Flag.Hidden) continue;
    if (!(t.flags & Flag.Hostile) || t.flags & Flag.Neutral) continue;
    const d = (t.x - x) ** 2 + (t.y - y) ** 2;
    if (d >= bd || !g.grid.los(e.x, e.y, t.x, t.y, MASK.projectile)) continue;
    bd = d;
    best = t;
  }
  return best;
}

export function calm(g: Game): boolean {
  const p = g.player;
  const r = LIFE.calm;
  for (const t of around(g, p.x, p.y, r)) {
    if ((t.kind === "enemy" || t.kind === "boss") && t.alive && !t.gone && t.flags & Flag.Hostile && !(t.flags & Flag.Neutral)) return false;
  }
  return true;
}

function attack(g: Game, rec: CompanionRec, e: Entity, t: Entity, from: { x: number; y: number }): boolean {
  const w = weaponOf(g, rec.npc);
  const reach = w.ranged ? w.ws.range : w.ws.reach + 0.4;
  const d = Math.hypot(t.x - from.x, t.y - from.y);
  if (d > reach) return false;
  if (rec.cd > 0) return true;
  const dir = Math.atan2(t.y - from.y, t.x - from.x);
  e.dir = dir;
  e.facing = Math.cos(dir) < 0 ? -1 : 1;
  rec.cd = w.ws.cd / LIFE.companionRate;
  g.emit({ t: "attack", id: e.id, weapon: w.id, kind: w.kind, x: from.x, y: from.y, dir, combo: 0 });
  if (w.ranged) g.emit({ t: "shoot", id: e.id, variant: w.id || "companion", x: from.x, y: from.y, dir });
  setAnim(e, "attack");
  const n = Math.max(1, w.ranged ? Math.min(3, w.ws.count) : 1);
  damage(g, t, w.ws.dmg * n, { source: e.id, element: w.ws.element, kb: w.ws.kb, dirX: Math.cos(dir), dirY: Math.sin(dir), kind: w.ranged ? "shot" : "melee" });
  return true;
}

function getUp(g: Game, rec: CompanionRec): void {
  rec.state = "follow";
  rec.downT = 0;
  rec.hp = Math.max(1, Math.round(companionMaxHp() / 2));
  const e = entityOf(g, rec);
  if (e) {
    e.alive = true;
    e.hp = rec.hp;
    e.invulnT = 1;
    setAnim(e, "idle");
    say(g, e, npcName(g, rec.npc), SAY.up);
  }
  g.emit({ t: "companion", npc: rec.npc, state: "up" });
}

function goDown(g: Game, rec: CompanionRec, e: Entity): void {
  rec.state = "down";
  rec.downT = 0;
  rec.hp = 0;
  e.hp = 0;
  e.alive = false;
  e.vx = e.vy = 0;
  setAnim(e, "dead");
  say(g, e, npcName(g, rec.npc), SAY.down);
  g.emit({ t: "companion", npc: rec.npc, state: "down" });
}

function seatsFree(g: Game): number {
  const v = playerVehicle(g);
  if (!v) return 0;
  return Math.max(0, (g.spec.vehicles?.find((x) => x.id === v.ref)?.seats ?? 2) - 1);
}

function walkOuts(g: Game): void {
  if (!g.spec.npcs.some((n) => n.memory)) return;
  for (const rec of [...life(g).comps]) if (npcRefuses(g, rec.npc) && calm(g)) dismiss(g, rec.npc);
}

export function tickCompanions(g: Game): void {
  if (!g.area.open || !g.d.ow?.life) return;
  walkOuts(g);
  const d = life(g);
  if (!d.comps.length) return;
  const p = g.player;
  const dt = g.dt;
  let seats = seatsFree(g);
  const isCalm = calm(g);
  const driving = !!playerVehicle(g);
  for (const rec of d.comps) {
    const e = resolve(g, rec);
    if (!e) continue;
    if (escorting(g, rec.npc)) continue;
    if (e.ai.owPin !== PIN && !e.ai.owPin) pin(e, PIN);
    rec.cd = Math.max(0, rec.cd - dt);
    rec.fx = 0;
    if (rec.state === "down") {
      e.vx = e.vy = 0;
      setAnim(e, "dead");
      if (isCalm) rec.downT += dt;
      if (rec.downT >= LIFE.downSeconds) getUp(g, rec);
      continue;
    }
    const role = roleOf(g, rec.npc);
    if (rec.lost && rec.state === "wait") {
      e.x = rec.wx;
      e.y = rec.wy;
      rec.lost = false;
      setFlag(e, Flag.Hidden, false);
    } else if (rec.lost && !driving) {
      const pt = regroupPoint(g);
      if (pt) {
        e.x = pt.x;
        e.y = pt.y;
        rec.lost = false;
        rec.riding = 0;
        setFlag(e, Flag.Hidden, false);
      }
    }
    const dist = Math.hypot(p.x - e.x, p.y - e.y);
    if (rec.state === "follow") {
      if (!rec.riding && dist > LIFE.regroup && !onScreen(g, e.x, e.y)) {
        rec.lost = true;
        if (driving) setFlag(e, Flag.Hidden, true);
        continue;
      }
      const board = rec.riding ? true : seats > 0;
      const speed = (g.moveSpeed || 5) * (dist > LIFE.catchUp ? LIFE.runMul : 1);
      const t = role !== "medic" && !rec.riding ? targetNear(g, e, e.x, e.y, LIFE.engage) : null;
      if (t && dist < LIFE.engage + 4) {
        rec.fx = 1;
        if (!attack(g, rec, e, t, e)) {
          steer(e, g, t.x, t.y, speed);
          moveBody(g.grid, null, e, e.vx * dt, e.vy * dt);
          setAnim(e, "move");
        } else e.vx = e.vy = 0;
      } else {
        const near = role === "medic" ? LIFE.follow * 1.6 : LIFE.follow;
        const riding = followOrRide(g, e, rec, near, Infinity, speed, board);
        if (riding) {
          seats--;
          if (role === "gunner") {
            const gt = targetNear(g, e, p.x, p.y, weaponOf(g, rec.npc).ws.range);
            if (gt) {
              rec.fx = 1;
              attack(g, rec, e, gt, p);
            }
          }
        } else setAnim(e, Math.abs(e.vx) + Math.abs(e.vy) > 0.1 ? "move" : "idle");
      }
    } else {
      const t = role !== "medic" ? targetNear(g, e, e.x, e.y, Math.min(LIFE.engage, 5)) : null;
      if (t) {
        rec.fx = 1;
        if (!attack(g, rec, e, t, e)) {
          steer(e, g, t.x, t.y, g.moveSpeed || 5);
          moveBody(g.grid, null, e, e.vx * dt, e.vy * dt);
        }
      } else if (Math.hypot(rec.wx - e.x, rec.wy - e.y) > 1) {
        steer(e, g, rec.wx, rec.wy, g.moveSpeed || 5);
        moveBody(g.grid, null, e, e.vx * dt, e.vy * dt);
        setAnim(e, "move");
      } else {
        e.vx = e.vy = 0;
        if (dist < 8) face(e, p.x, p.y);
        setAnim(e, "idle");
      }
    }
    if (!rec.riding && !(e.flags & Flag.Hidden)) {
      hostileTouch(g, e);
      if (e.hp <= 0 || !e.alive) {
        goDown(g, rec, e);
        continue;
      }
    }
    if (role === "medic" && isCalm && p.alive && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + (p.maxHp * LIFE.medicHealPct * dt) / 100);
      g.d.state.player.hp = Math.max(0, Math.ceil(p.hp));
    }
    rec.hp = e.hp;
  }
}

export function companionsLoaded(g: Game, fromSave: boolean): void {
  if (!g.d.ow?.life) return;
  for (const rec of life(g).comps) {
    const e = fromSave ? entityOf(g, rec) : undefined;
    if (e) {
      adopt(g, rec, e);
      continue;
    }
    rec.id = 0;
    rec.riding = 0;
    rec.lost = true;
  }
}

export function companionsRespawned(g: Game): void {
  for (const rec of life(g).comps) {
    if (rec.state === "down") getUp(g, rec);
    rec.lost = true;
  }
}
