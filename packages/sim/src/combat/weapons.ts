/**
 * Player weapons, keyed by WEAPON_KINDS id. Three slots map to the Attack,
 * Secondary and Special buttons. Presses are buffered (FEEL.inputBuffer) so an
 * attack pressed slightly early still fires; melee combos queue the next hit.
 */
import { ARSENAL, Button, WEAPON_DAMAGE, t5, type Weapon } from "@gen/spec";
import type { Swing, WeaponSlot } from "../data";
import type { Entity } from "../entity";
import { Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { angDiff, clamp, deg } from "../math";
import { pct, type WeaponStats } from "../stats";
import { aimDir, nearestHostile } from "./aim";
import { damage } from "./damage";
import { spawnShot } from "./projectiles";
import { areaDamage, breakTile, spawnZone } from "./zones";
import { hitObject } from "../objects";
import { Tile } from "@gen/spec";
import { MASK } from "../world/grid";

export interface WeaponImpl {
  /** Passive weapons act on their own; their button does nothing. */
  passive?: boolean;
  leaves?: "tiles" | "all";
  /** Extra readiness check (boomerang must be back). */
  ready?(g: Game, slot: WeaponSlot): boolean;
  /** Buffered press with the cooldown ready. */
  fire?(g: Game, slot: WeaponSlot, ws: WeaponStats, i: number, w: Weapon): void;
  /** Every world tick while equipped. */
  update?(g: Game, slot: WeaponSlot, ws: WeaponStats, i: number, w: Weapon): void;
  equip?(g: Game, slot: WeaponSlot, ws: WeaponStats, w: Weapon): void;
  unequip?(g: Game, slot: WeaponSlot): void;
}

/**
 * Ammunition (S3 arsenal, open/crime/arsenal.ts). While no hook is set, or the hook
 * says a weapon has no magazine, weapons never run dry: games without spec.open play
 * exactly as before.
 */
export interface AmmoHook {
  /** May slot i fire weapon w now? Called only for a buffered press with the cooldown ready. */
  canFire(g: Game, i: number, w: Weapon): boolean;
  /** Slot i fired weapon w once: take a round. */
  spent(g: Game, i: number, w: Weapon): void;
}
let ammoHook: AmmoHook | null = null;
export function setAmmoHook(h: AmmoHook | null): void {
  ammoHook = h;
}

/**
 * Bare hands (open/survival/mining.ts). A player whose Attack weapon does not swing (a bow, a gun) could
 * never work a block: mining watches melee swings. With a hook set, an Attack press that the hook says goes
 * to a block in front becomes a bare-handed swing instead of the shot. The swing has no reach against
 * bodies, so it hurts nobody; it is there for the mining hook to see.
 */
export type HandHook = (g: Game, dir: number) => boolean;
let handHook: HandHook | null = null;
export function setHandHook(h: HandHook | null): void {
  handHook = h;
}
const MELEE_KINDS = new Set(["melee_swing", "melee_thrust", "melee_spin"]);

/** The swing of an empty hand at a block: short, without damage or reach. */
function handSwing(g: Game, slot: WeaponSlot, i: number, w: Weapon, dir: number): void {
  faceDir(g, dir);
  const dur = FEEL.swingMin;
  g.d.pl.swing = { slot: i, t: 0, dur, dir, combo: 1, final: false, shape: "cone", reach: 0, w: deg(FEEL.topArcDeg) / 2, dmg: 0, kb: 0, element: "none", hits: [], weapon: w.id };
  slot.cd = slot.cdMax = dur;
  // The weapon id stays a real one for whoever looks it up; the kind says it is a swing, not a shot.
  g.emit({ t: "attack", id: g.player.id, weapon: w.id, kind: "melee_swing", x: g.player.x, y: chest(g), dir, combo: 1 });
}

const BUTTONS = [Button.Attack, Button.Secondary, Button.Special];
const HOLD_REPEAT = new Set(["ranged_shot", "thrown_bomb", "boomerang", "ranged_auto", "ranged_spray"]);
/**
 * Melee kinds that also repeat while held in an open world, at the weapon's own rate (the
 * same swings fast tapping gives). Chopping trees and mining rock with held swings is
 * most of a survival game; regional games keep tap-only melee, whose combo timing and
 * bot balance were tuned for presses.
 */
const OPEN_HOLD_REPEAT = new Set(["melee_swing", "melee_thrust", "melee_spin"]);
const q: Entity[] = [];

const chest = (g: Game) => (g.side ? g.player.y - g.player.h * 0.55 : g.player.y);
const rollCrit = (g: Game) => g.rand() < FEEL.critBase + pct(g.mods, "crit");

function emitAttack(g: Game, w: Weapon, dir: number, combo: number): void {
  const p = g.player;
  g.emit({ t: "attack", id: p.id, weapon: w.id, kind: w.kind, x: p.x, y: chest(g), dir, combo });
}

function faceDir(g: Game, dir: number): void {
  const p = g.player;
  const c = Math.cos(dir);
  if (c > 0.15) p.facing = 1;
  else if (c < -0.15) p.facing = -1;
  if (!g.side) p.dir = dir;
  g.d.pl.aimDir = dir;
}

/* ------------------------------------------------------------------ melee */

function melee(shape: Swing["shape"]): WeaponImpl {
  return {
    fire(g, slot, ws, i, w) {
      const P = g.d.pl;
      const p = g.player;
      const max = Math.max(1, Math.min(3, w.count));
      const combo = slot.comboT > 0 && slot.combo > 0 && slot.combo < max ? slot.combo + 1 : 1;
      const final = max > 1 && combo === max;
      const dur = clamp(ws.cd * FEEL.swingFrac, FEEL.swingMin, FEEL.swingMax);
      const dir = aimDir(g, ws.reach + 2);
      faceDir(g, dir);
      const reach = shape === "line" ? ws.reach * FEEL.thrustReachMul : shape === "cone" ? ws.reach + 0.4 : ws.reach;
      const half = shape === "cone" ? deg(g.side ? FEEL.sideArcDeg : FEEL.topArcDeg) / 2 : shape === "line" ? FEEL.thrustWidth / 2 : 0;
      P.swing = {
        slot: i, t: 0, dur, dir, combo, final, shape, reach, w: half,
        dmg: ws.dmg * (final ? FEEL.finisherDamage : 1), kb: ws.kb * (final ? FEEL.finisherKnockback : 1),
        element: ws.element, hits: [], weapon: w.id,
      };
      slot.combo = final || max === 1 ? 0 : combo;
      slot.comboT = dur + FEEL.comboWindow;
      slot.cd = slot.cdMax = final || max === 1 ? ws.cd : dur * 0.75;
      // A small lunge sells the swing.
      if (g.side) {
        if (p.grounded && Math.abs(Math.cos(dir)) > 0.5) p.vx += Math.sign(Math.cos(dir)) * FEEL.lungeSide;
      } else {
        p.vx += Math.cos(dir) * FEEL.lungeTop;
        p.vy += Math.sin(dir) * FEEL.lungeTop;
      }
      emitAttack(g, w, dir, combo);
    },
  };
}

function updateSwing(g: Game): void {
  const P = g.d.pl;
  const sw = P.swing!;
  sw.t += g.dt;
  if (sw.t <= sw.dur * FEEL.swingActive) meleeHits(g, sw);
  if (sw.t >= sw.dur) P.swing = null;
}

function inShape(sw: Swing, dx: number, dy: number, tr: number): boolean {
  const d = Math.hypot(dx, dy);
  switch (sw.shape) {
    case "cone":
      if (d > sw.reach + tr) return false;
      if (d < tr + 0.3) return true;
      return Math.abs(angDiff(Math.atan2(dy, dx), sw.dir)) <= sw.w + Math.atan2(tr, d);
    case "line": {
      const c = Math.cos(sw.dir);
      const s = Math.sin(sw.dir);
      const along = dx * c + dy * s;
      const perp = Math.abs(-dx * s + dy * c);
      return along >= -tr && along <= sw.reach + tr && perp <= sw.w + tr;
    }
    default:
      return d <= sw.reach + tr;
  }
}

function meleeHits(g: Game, sw: Swing): void {
  const p = g.player;
  const ox = p.x;
  const oy = chest(g);
  const R = sw.reach + 2;
  const near = g.spatial.query(ox - R, oy - R, ox + R, oy + R, q);
  let pogo = false;
  for (let i = 0; i < near.length; i++) {
    const t = near[i]!;
    if (!t.alive || t.team === Team.Player || sw.hits.includes(t.id)) continue;
    const hittable = t.kind === "enemy" || t.kind === "boss" || (t.kind === "object" && t.obj?.hittable);
    if (!hittable || t.spawnT > 0) continue;
    const ty = g.side ? t.y - t.h / 2 : t.y;
    const dx = t.x - ox;
    const dy = ty - oy;
    if (!inShape(sw, dx, dy, Math.max(t.w, t.h) * 0.5)) continue;
    sw.hits.push(t.id);
    if (t.kind === "object") {
      hitObject(g, t, sw.dmg, sw.element, p.id);
      continue;
    }
    const crit = rollCrit(g);
    const m = Math.hypot(dx, dy) || 1;
    const kx = g.side ? Math.sign(dx) || p.facing : dx / m;
    const ky = g.side ? 0 : dy / m;
    if (damage(g, t, sw.dmg * (crit ? 2 : 1), { source: p.id, element: sw.element, kb: sw.kb, dirX: kx, dirY: ky, crit, kind: "melee" })) {
      if (g.side && sw.dir > 1.2 && sw.dir < 1.95) pogo = true;
    }
  }
  // Breakable tiles inside the swing.
  const r = Math.ceil(sw.reach);
  for (let cy = Math.floor(oy) - r; cy <= Math.floor(oy) + r; cy++)
    for (let cx = Math.floor(ox) - r; cx <= Math.floor(ox) + r; cx++) {
      if (g.grid.at(cx, cy) !== Tile.Breakable) continue;
      if (inShape(sw, cx + 0.5 - ox, cy + 0.5 - oy, 0.5)) breakTile(g, cx, cy);
    }
  if (pogo) {
    // Downward strike in the air bounces off what it hits.
    p.vy = -g.env.jumpSpeed * FEEL.stompBounceMul;
    g.d.pl.jumping = true;
    g.d.pl.cut = false;
    g.d.pl.airDash = 1;
    if (g.has("double_jump")) g.d.pl.airJumps = 1;
  }
}

/* ----------------------------------------------------------------- ranged */

function shoot(g: Game, ws: WeaponStats, w: Weapon, dir: number, dmgMul = 1, rMul = 1, extraPierce = 0, speedMul = 1): void {
  const p = g.player;
  const n = Math.max(1, ws.count);
  const spread = ws.spread > 0 ? ws.spread : n > 1 ? 10 * (n - 1) : 0;
  const ox = p.x + Math.cos(dir) * 0.4;
  const oy = chest(g) + Math.sin(dir) * 0.4;
  for (let k = 0; k < n; k++) {
    let a = dir + deg(spread) * (n > 1 ? k / (n - 1) - 0.5 : 0);
    const crit = rollCrit(g);
    const lob = ws.arc && !g.side;
    if (ws.arc && g.side && Math.abs(Math.cos(a)) > 0.5) a += Math.cos(a) > 0 ? -0.35 : 0.35;
    spawnShot(g, {
      owner: p.id, team: Team.Player, x: ox, y: oy, dir: a, speed: ws.speed * speedMul, range: ws.range,
      dmg: ws.dmg * dmgMul * (crit ? 2 : 1), element: ws.element, kb: ws.kb * 0.6, variant: w.id,
      kind: lob ? "lob" : "bullet", pierce: ws.pierce + extraPierce, bounce: ws.bounce, homing: ws.homing,
      grav: ws.arc && g.side ? 20 : 0, r: 0.18 * rMul, crit, blast: 0.6 * rMul,
      lobX: lob ? p.x + Math.cos(a) * ws.range * 0.6 : undefined, lobY: lob ? p.y + Math.sin(a) * ws.range * 0.6 : undefined,
    });
  }
}

const rangedShot: WeaponImpl = {
  fire(g, slot, ws, _i, w) {
    const dir = aimDir(g, ws.range);
    faceDir(g, dir);
    shoot(g, ws, w, dir);
    slot.cd = slot.cdMax = ws.cd;
    emitAttack(g, w, dir, 0);
  },
};

/** Shots per second of a hold-to-fire weapon (ranged_auto, and the pulses of ranged_spray). */
const autoCd = (w: Weapon) => 1 / t5(ARSENAL.autoRate, w.speed);

/** ranged_auto: fires while held at ARSENAL.autoRate[speed]; each shot wanders within the weapon's spread. */
const rangedAuto: WeaponImpl = {
  fire(g, slot, ws, _i, w) {
    const base = aimDir(g, ws.range);
    faceDir(g, base);
    const jitter = ws.count <= 1 && ws.spread > 0 ? deg(ws.spread) * (g.rand() - 0.5) : 0;
    shoot(g, ws, w, base + jitter);
    slot.cd = slot.cdMax = autoCd(w);
    emitAttack(g, w, base, 0);
  },
};

/** Half-angle of a spray cone when the weapon gives no spread. */
const SPRAY_HALF_DEG = 22;

/**
 * ranged_spray: a short cone in front of the player that hurts everything in it, one
 * pulse per auto-fire period while held. Walls stop it (line of sight from the nozzle).
 */
const rangedSpray: WeaponImpl = {
  leaves: "all",
  fire(g, slot, ws, _i, w) {
    const p = g.player;
    const dir = aimDir(g, ws.range);
    faceDir(g, dir);
    const reach = ws.reach + 1.5;
    const half = deg(ws.spread > 0 ? ws.spread / 2 : SPRAY_HALF_DEG);
    const ox = p.x;
    const oy = chest(g);
    const R = reach + 1;
    const near = g.spatial.query(ox - R, oy - R, ox + R, oy + R, q);
    for (let k = 0; k < near.length; k++) {
      const t = near[k]!;
      if (!t.alive || t.team === Team.Player || t.spawnT > 0) continue;
      const hittable = t.kind === "enemy" || t.kind === "boss" || (t.kind === "object" && t.obj?.hittable);
      if (!hittable) continue;
      const ty = g.side ? t.y - t.h / 2 : t.y;
      const dx = t.x - ox;
      const dy = ty - oy;
      const tr = Math.max(t.w, t.h) * 0.5;
      const d = Math.hypot(dx, dy);
      if (d > reach + tr) continue;
      if (d > tr + 0.3 && Math.abs(angDiff(Math.atan2(dy, dx), dir)) > half + Math.atan2(tr, d)) continue;
      if (!g.grid.los(ox, oy, t.x, ty, MASK.projectile)) continue;
      if (t.kind === "object") {
        hitObject(g, t, ws.dmg * 0.5, ws.element, p.id);
        continue;
      }
      const m = d || 1;
      damage(g, t, ws.dmg * 0.5, { source: p.id, element: ws.element, kb: ws.kb * 0.3, dirX: dx / m, dirY: dy / m, kind: "area" });
    }
    slot.cd = slot.cdMax = autoCd(w);
    emitAttack(g, w, dir, 0);
  },
};

const rangedCharge: WeaponImpl = {
  fire(_g, slot) {
    slot.charging = true;
    slot.charge = 0;
  },
  update(g, slot, ws, i, w) {
    if (!slot.charging) return;
    if (g.held(BUTTONS[i]!)) {
      slot.charge = Math.min(1, slot.charge + g.dt / FEEL.chargeTime);
      return;
    }
    const c = slot.charge;
    slot.charging = false;
    slot.charge = 0;
    const dir = aimDir(g, ws.range);
    faceDir(g, dir);
    shoot(g, ws, w, dir, 1 + 1.5 * c, 1 + 1.5 * c, c >= 1 ? 1 : 0, 1 + 0.3 * c);
    slot.cd = slot.cdMax = ws.cd;
    emitAttack(g, w, dir, c >= 1 ? 2 : 1);
  },
};

const thrownBomb: WeaponImpl = {
  fire(g, slot, ws, _i, w) {
    const p = g.player;
    const dir = aimDir(g, ws.range);
    faceDir(g, dir);
    const blast = 0.8 + ws.reach * 0.6;
    const linger = ws.element === "fire" ? "pool_fire" : ws.element === "poison" ? "pool_poison" : ws.element === "ice" ? "pool_ice" : "";
    const base = { owner: p.id, team: Team.Player, dmg: ws.dmg, element: ws.element, kb: ws.kb, variant: w.id, kind: "bomb" as const, blast, linger, r: 0.25 };
    if (g.side) {
      let a = dir;
      if (Math.abs(Math.cos(dir)) > 0.5) a = Math.cos(dir) > 0 ? -0.65 : Math.PI + 0.65;
      spawnShot(g, { ...base, x: p.x, y: chest(g), dir: a, speed: 10, range: 0, grav: 28, fuse: 0.9 });
    } else {
      const d = Math.min(ws.range * 0.4, g.grid.castDist(p.x, p.y, dir, ws.range * 0.4, 2 | 4 | 1));
      const e = spawnShot(g, { ...base, x: p.x, y: p.y, dir, speed: 12, range: 0, fuse: 1, lobX: p.x + Math.cos(dir) * d, lobY: p.y + Math.sin(dir) * d });
      e.proj!.life = e.proj!.ft + 0.4;
    }
    slot.cd = slot.cdMax = ws.cd * 1.4;
    emitAttack(g, w, dir, 0);
  },
};

const boomerang: WeaponImpl = {
  ready(g, slot) {
    if (slot.out && !g.get(slot.out)) slot.out = 0;
    return slot.out === 0;
  },
  fire(g, slot, ws, _i, w) {
    const p = g.player;
    const dir = aimDir(g, ws.range);
    faceDir(g, dir);
    const e = spawnShot(g, {
      owner: p.id, team: Team.Player, x: p.x, y: chest(g), dir, speed: ws.speed, range: ws.range * 1.2,
      dmg: ws.dmg, element: ws.element, kb: ws.kb * 0.6, variant: w.id, kind: "boomerang", pierce: 999, r: 0.3,
    });
    slot.out = e.id;
    slot.cd = slot.cdMax = ws.cd * 0.5;
    emitAttack(g, w, dir, 0);
  },
};

const orbit: WeaponImpl = {
  passive: true,
  leaves: "tiles",
  equip(g, slot, ws, w) {
    orbit.unequip!(g, slot);
    const n = Math.max(1, ws.count);
    for (let k = 0; k < n; k++) {
      const e = spawnShot(g, {
        owner: g.player.id, team: Team.Player, x: g.player.x, y: chest(g), dir: 0, speed: 0, range: 1,
        dmg: ws.dmg * 0.6, element: ws.element, kb: ws.kb * 0.5, variant: w.id, kind: "orbit", r: 0.3,
      });
      e.proj!.phase = (k / n) * Math.PI * 2;
      slot.orbs.push(e.id);
    }
  },
  unequip(g, slot) {
    for (const id of slot.orbs) {
      const e = g.get(id);
      if (e) g.remove(e);
    }
    slot.orbs.length = 0;
  },
  update(g, slot, ws) {
    const p = g.player;
    const R = FEEL.orbitRadius * ws.area;
    const a0 = p.t * FEEL.orbitSpeed;
    for (const id of slot.orbs) {
      const e = g.get(id);
      if (!e) continue;
      const a = a0 + e.proj!.phase;
      e.x = p.x + Math.cos(a) * R;
      const cy = chest(g) + Math.sin(a) * R * (g.side ? 1 : 0.8);
      e.y = g.side ? cy + e.proj!.r : cy;
      e.dir = a + Math.PI / 2;
      e.active = true;
    }
  },
};

const aura: WeaponImpl = {
  passive: true,
  equip(g, slot, ws) {
    aura.unequip!(g, slot);
    const z = spawnZone(g, "aura", g.player.x, chest(g), ws.reach * 1.3, { team: Team.Player, dmg: 0, element: ws.element, life: 1, period: 0, follow: g.player.id });
    slot.orbs.push(z.id);
    slot.pulseT = ws.cd * FEEL.auraCooldownMul;
  },
  unequip: orbit.unequip,
  update(g, slot, ws, _i, w) {
    slot.pulseT -= g.dt;
    const z = slot.orbs[0] ? g.get(slot.orbs[0]) : undefined;
    if (z) z.zone!.r = ws.reach * 1.3;
    if (slot.pulseT > 0) return;
    slot.pulseT = ws.cd * FEEL.auraCooldownMul;
    slot.cd = slot.cdMax = slot.pulseT;
    areaDamage(g, g.player.x, chest(g), ws.reach * 1.3, ws.dmg, Team.Player, ws.element, ws.kb * 0.5, g.player.id);
    emitAttack(g, w, 0, 0);
  },
};

const autoShot: WeaponImpl = {
  passive: true,
  leaves: "all",
  update(g, slot, ws, _i, w) {
    if (slot.cd > 0) return;
    const t = nearestHostile(g, Math.min(FEEL.autoShotRange, ws.range));
    if (!t) return;
    const ty = g.side ? t.y - t.h / 2 : t.y;
    const dir = Math.atan2(ty - chest(g), t.x - g.player.x);
    shoot(g, ws, w, dir);
    slot.cd = slot.cdMax = ws.cd;
    emitAttack(g, w, dir, 0);
  },
};

const healPulse: WeaponImpl = {
  leaves: "all",
  ready(g) {
    return g.player.hp < g.player.maxHp;
  },
  fire(g, slot, ws, _i, w) {
    const p = g.player;
    const pctHeal = FEEL.healPulseBasePct + FEEL.healPulsePerTier * (w.damage - 1);
    p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round((p.maxHp * pctHeal) / 100)));
    g.d.state.player.hp = p.hp;
    slot.cd = slot.cdMax = ws.cd * FEEL.healPulseCooldownMul;
    spawnZone(g, "heal", p.x, chest(g), 1.2, { team: Team.Player, dmg: 0, element: "none", life: 0.5, period: 0 });
    emitAttack(g, w, 0, 0);
  },
};

export const WEAPON_IMPLS: Record<string, WeaponImpl> = {
  melee_swing: melee("cone"),
  melee_thrust: melee("line"),
  melee_spin: melee("circle"),
  ranged_shot: rangedShot,
  ranged_charge: rangedCharge,
  ranged_auto: rangedAuto,
  ranged_spray: rangedSpray,
  thrown_bomb: thrownBomb,
  boomerang,
  orbit,
  aura,
  auto_shot: autoShot,
  heal_pulse: healPulse,
  none: { leaves: "all" },
};

export function playerBreaks(g: Game, what: "tiles" | "crates"): boolean {
  if (g.side && g.has("ground_pound")) return true;
  const wv = g.d.state.player.weapons;
  return g.spec.weapons.some((w) => {
    if (w.id !== wv.primary && w.id !== wv.secondary && w.id !== wv.special) return false;
    const leaves = WEAPON_IMPLS[w.kind]?.leaves;
    return !leaves || (what === "crates" && leaves === "tiles");
  });
}

/** Sync slots with state.player.weapons; (re)equip passive weapons. Called from recalcPlayer. */
export function equipSlots(g: Game): void {
  const wv = g.d.state.player.weapons;
  const ids = [wv.primary, wv.secondary, wv.special];
  for (let i = 0; i < 3; i++) {
    const slot = g.d.slots[i]!;
    const w = g.spec.weapons.find((x) => x.id === ids[i]);
    const id = w ? w.id : "";
    if (slot.id !== id) {
      if (slot.id) WEAPON_IMPLS[slot.kind]?.unequip?.(g, slot);
      slot.id = id;
      slot.kind = w ? w.kind : "none";
      slot.cd = 0;
      slot.combo = 0;
      slot.comboT = 0;
      slot.charging = false;
      slot.out = 0;
      slot.orbs = [];
    }
    if (w && g.player) {
      const impl = WEAPON_IMPLS[w.kind];
      if (impl?.equip) {
        const fake = statsFor(g, w);
        // Re-equip passive weapons when their orb count changes or nothing is out.
        const want = w.kind === "orbit" ? Math.max(1, fake.count) : 1;
        if (slot.orbs.length !== want || slot.orbs.some((o) => !g.get(o))) impl.equip(g, slot, fake, w);
      }
    }
  }
}

function statsFor(g: Game, w: Weapon): WeaponStats {
  const i = g.d.slots.findIndex((s) => s.id === w.id);
  return g.wstats[i] ?? {
    dmg: t5(WEAPON_DAMAGE, w.damage), cd: 0.5, reach: 1.6, range: 10, speed: 14, kb: 4, count: w.count, spread: w.spread,
    pierce: w.pierce, bounce: w.bounce, homing: w.homing, arc: w.arc, element: w.element, area: 1,
  };
}

export function updateWeapons(g: Game): void {
  const P = g.d.pl;
  const p = g.player;
  if (!p.alive) return;
  const dt = g.dt;
  if (P.swing) updateSwing(g);
  // Open-world build mode (S4): Attack and Secondary place and take down blocks; nothing fires.
  const building = !!g.d.state.open?.build;
  const canAct = !building && P.dashT <= 0 && P.pound === 0 && !P.climbing && P.hurtLock <= 0 && p.stunT <= 0;
  for (let i = 0; i < 3; i++) {
    const slot = g.d.slots[i]!;
    slot.cd -= dt;
    slot.comboT -= dt;
    const ws = g.wstats[i];
    const w = slot.id ? g.spec.weapons.find((x) => x.id === slot.id) : undefined;
    if (!w || !ws || (i === 2 && g.has("shield_block"))) {
      slot.buf = 0;
      continue;
    }
    const impl = WEAPON_IMPLS[slot.kind] ?? WEAPON_IMPLS.none!;
    impl.update?.(g, slot, ws, i, w);
    if (impl.passive || !impl.fire) {
      slot.buf = 0;
      continue;
    }
    // Holding the button keeps firing shots (friendlier on touch); regional melee needs presses for combos.
    if (building) {
      slot.buf = 0;
      continue;
    }
    const repeat = HOLD_REPEAT.has(slot.kind) || (!!g.spec.open && OPEN_HOLD_REPEAT.has(slot.kind));
    if (repeat && g.held(BUTTONS[i]!)) slot.buf = Math.max(slot.buf, dt);
    if (slot.buf > 0 && slot.cd <= 0 && canAct && (!P.swing || P.swing.slot === i) && (impl.ready?.(g, slot) ?? true)) {
      slot.buf = 0;
      if (i === 0 && handHook && !MELEE_KINDS.has(slot.kind) && !g.side) {
        const dir = aimDir(g, ws.reach + 2);
        if (handHook(g, dir)) {
          handSwing(g, slot, i, w, dir);
          continue;
        }
      }
      if (!w.ammo || !ammoHook || ammoHook.canFire(g, i, w)) {
        impl.fire(g, slot, ws, i, w);
        if (w.ammo && ammoHook) ammoHook.spent(g, i, w);
      }
    }
    slot.buf -= dt;
  }
}
