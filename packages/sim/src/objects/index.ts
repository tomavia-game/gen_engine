/**
 * World objects, keyed by OBJECT_TYPES id. An object is an entity of kind
 * "object" whose `variant` is its type and whose `obj` bag holds its resolved
 * parameters and state. Persistent state (opened, broken, lit, toggled) is
 * mirrored into the area memory under the spawn uid so it survives leaving the
 * area and save/load.
 *
 * Doors, breakables, push blocks and ladders write into the collision grid.
 * Moving and falling platforms are one-way-from-above solids handled by the
 * collision code through `g.platforms`.
 */
import { DEFEND_TARGET_HP, FAIR, Flag, SIM_DEFEND, SIM_SWITCH_STAYS, t5, Tile, SIM_STEP_PRESS, type Spawn, type WorldObject } from "@gen/spec";
import type { Entity } from "../entity";
import { setAnim, setFlag, Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { memory } from "../area";
import { HIT_D, HIT_U, moveBody } from "../world/collide";
import { damage, hurtPlayer, kill, overlap } from "../combat/damage";
import { regionDifficulty, spawnPickup } from "../spawn";
import { gateConsume, gateNeed, gateOpen, pickupNeed, pickupsGated, type GateSpec } from "../logic/gates";
import { giveItem, takeItem } from "../logic/items";
import { startTell } from "../ai/helpers";
import { interactNpc } from "../logic/dialogue";
import { altarAskedFor, deliveryWanted, tryDeliver } from "../logic/quests";
import { defendFalls } from "../logic/defend";
import { openSign, requestTransition, setCheckpoint, openCampfire } from "../modes";
import { setFlagValue } from "../logic";
import { outsideDoor } from "../rooms";
import { interactText } from "../guide/hints";
import { capitalize, definite } from "../guide/words";

const definiteName = (name: string) => capitalize(definite(name));

export interface ObjectImpl {
  init(g: Game, e: Entity): void;
  update?(g: Game, e: Entity): void;
  /** Can the player use it right now (shows Flag.Interactable)? */
  canUse?(g: Game, e: Entity): boolean;
  use?(g: Game, e: Entity): void;
  /** Hit by a player attack. Return true if it reacted. */
  hit?(g: Game, e: Entity, dmg: number, element: string): boolean;
  /** Re-apply grid writes after a save is loaded. */
  restore?(g: Game, e: Entity): void;
  onBreak?(g: Game, e: Entity): void;
}

/* ------------------------------------------------------------- utilities */

function persist(g: Game, e: Entity, key: string, value: unknown): void {
  e.obj![key] = value;
  if (!e.uid) return;
  const m = memory(g, g.area.id);
  (m.objs[e.uid] ??= {})[key] = value;
}

function evt(g: Game, e: Entity, state: "open" | "close" | "on" | "off" | "break" | "use"): void {
  g.emit({ t: "object", id: e.id, ref: e.ref, type: e.variant, state, x: e.x, y: g.side ? e.y - e.h / 2 : e.y });
}

/** Tile cells covered by an object's box. */
function cells(g: Game, e: Entity): number[] {
  const out: number[] = [];
  const x0 = Math.floor(e.x - e.w / 2 + 0.01);
  const x1 = Math.floor(e.x + e.w / 2 - 0.01);
  const y0 = Math.floor((g.side ? e.y - e.h : e.y - e.h / 2) + 0.01);
  const y1 = Math.floor((g.side ? e.y : e.y + e.h / 2) - 0.01);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < g.area.w && y < g.area.h) out.push(y * g.area.w + x);
  return out;
}

function writeCells(g: Game, e: Entity, tile: number | null): void {
  const list: number[] = e.obj!.cells ?? (e.obj!.cells = cells(g, e));
  for (const c of list) g.grid.tiles[c] = tile === null ? g.area.tiles[c]! : tile;
  g.grid.touch();
}

function playerNear(g: Game, e: Entity, r: number): boolean {
  const p = g.player;
  const py = g.side ? p.y - p.h / 2 : p.y;
  const ey = g.side ? e.y - e.h / 2 : e.y;
  return Math.abs(p.x - e.x) <= e.w / 2 + r && Math.abs(py - ey) <= e.h / 2 + r;
}

function playerTouches(g: Game, e: Entity, shrink = 0.1): boolean {
  return g.player.alive && overlap(g, g.player, e, shrink);
}

const hazardDmg = (g: Game) => Math.max(1, Math.round(g.d.state.player.maxHp * FEEL.hazardDamagePct));

function hurtByHazard(g: Game, e: Entity): void {
  const p = g.player;
  const dx = p.x - e.x;
  hurtPlayer(g, e.obj!.dmg ?? hazardDmg(g), { source: e.id, element: e.element, kb: 6, dirX: Math.sign(dx) || 1, dirY: g.side ? 0 : Math.sign(p.y - e.y), kind: "contact" });
}

/** Position along a polyline path, ping-ponging, u in 0..1 over one period. */
function pathPos(path: { x: number; y: number }[], u: number): { x: number; y: number } {
  if (path.length === 1) return path[0]!;
  const s = u < 0.5 ? u * 2 : 2 - u * 2;
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.y - path[i - 1]!.y);
  let d = s * total;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= l || i === path.length - 1) {
      const f = l > 0 ? Math.min(1, d / l) : 0;
      return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    }
    d -= l;
  }
  return path[path.length - 1]!;
}

/** Rhythm helper: phase 0..1 through the object's period, offset by its id so rows desync. */
function rhythm(g: Game, e: Entity): number {
  const period = e.obj!.period || 3;
  return ((g.d.playTime + (e.obj!.offset ?? 0)) % period) / period;
}

/* ---------------------------------------------------------------- doors */

function doorShouldOpen(g: Game, e: Entity): boolean {
  const o = e.obj!;
  if (o.sealed) {
    // Never shut a sealed room's door with the player on its outer side (knocked back into the doorway).
    const room = o.sealRoom ? g.area.rooms.find((r) => r.id === o.sealRoom) : undefined;
    return !!room && outsideDoor(g, e, room) && !!o.open;
  }
  if (o.forced === "open") return true;
  if (o.forced === "close") return false;
  if (o.unlocked) return true;
  // A gateless door that belongs to a room only closes while that room is sealed.
  if (!o.gate) return !!o.opened || !!o.sealRoom;
  return gateOpen(g, o.gate, e);
}

function setDoor(g: Game, e: Entity, open: boolean): void {
  const o = e.obj!;
  if (o.open === open) return;
  if (!open && playerTouches(g, e, 0)) return; // never close on the player
  o.open = open;
  writeCells(g, e, open ? null : Tile.Solid);
  setAnim(e, open ? "open" : "closed");
  evt(g, e, open ? "open" : "close");
}

export function setDoorSealed(g: Game, e: Entity, sealed: boolean): void {
  e.obj!.sealed = sealed;
  setDoor(g, e, doorShouldOpen(g, e));
}

/* ------------------------------------------------------------ the table */

const solidBlock = (g: Game, e: Entity) => writeCells(g, e, Tile.Solid);

export const OBJECT_IMPLS: Record<string, ObjectImpl> = {
  chest: {
    init(_g, e) {
      setAnim(e, e.obj!.opened ? "open" : "closed");
    },
    canUse: (g, e) => !e.obj!.opened,
    use(g, e) {
      const o = e.obj!;
      if (o.gate && !gateOpen(g, o.gate, e)) {
        g.emit({ t: "hint", about: "locked", text: gateNeed(g, o.gate, "This chest") });
        return;
      }
      gateConsume(g, o.gate);
      persist(g, e, "opened", true);
      setAnim(e, "open");
      evt(g, e, "open");
      if (o.item) giveItem(g, o.item, 1, { x: e.x, y: e.y });
      if (o.secret) g.d.state.stats.secretsFound++;
      g.signal("interact", e.ref, 0);
    },
  },
  door: {
    init(g, e) {
      const o = e.obj!;
      o.open = !doorShouldOpen(g, e); // force the first setDoor to write
      setDoor(g, e, doorShouldOpen(g, e));
    },
    update(g, e) {
      const o = e.obj!;
      // Keys open by walking up to the door with the key.
      if (!o.open && o.gate?.kind === "key" && !o.unlocked && !o.sealed && gateOpen(g, o.gate, e) && playerNear(g, e, 0.6)) {
        gateConsume(g, o.gate);
        persist(g, e, "unlocked", true);
        countUse(g, e);
        g.signal("interact", e.ref, 0);
      }
      setDoor(g, e, doorShouldOpen(g, e));
      // A gated door opens as soon as its gate is met, wherever the player stands (a key made two districts
      // away, a game loaded with the key held). Walking up to it is still the player opening it: the use
      // counts once, or "Open the Lair Door" would never end for a door that already stands open.
      if (o.open && o.gate && !o.unlocked && !o.sealed && !g.d.used[e.ref] && playerNear(g, e, 0.6)) {
        countUse(g, e);
        g.signal("interact", e.ref, 0);
      }
      if (!o.open && !o.sealed && o.gate && playerNear(g, e, 0.5) && !o.told) {
        o.told = true;
        g.emit({ t: "hint", about: "locked", text: gateNeed(g, o.gate, o.name ? `${definiteName(o.name)}` : "This door") });
      } else if (!playerNear(g, e, 1.5)) o.told = false;
    },
    canUse: (g, e) => !e.obj!.open && !e.obj!.gate && !e.obj!.sealed && !e.obj!.sealRoom && e.obj!.forced !== "close",
    use(g, e) {
      persist(g, e, "opened", true);
      g.signal("interact", e.ref, 0);
    },
    restore(g, e) {
      writeCells(g, e, e.obj!.open ? null : Tile.Solid);
    },
  },
  switch: {
    init(_g, e) {
      e.obj!.hittable = true;
      setAnim(e, e.obj!.on ? "on" : "off");
    },
    canUse: (g, e) => !staysOn(g, e),
    use(g, e) {
      if (!staysOn(g, e)) toggleSwitch(g, e);
    },
    hit(g, e) {
      if (staysOn(g, e)) return false;
      if ((e.obj!.hitT ?? 0) > g.d.playTime) return false;
      e.obj!.hitT = g.d.playTime + 0.4;
      toggleSwitch(g, e);
      return true;
    },
  },
  pressure_plate: {
    init(_g, e) {
      setAnim(e, "off");
    },
    update(g, e) {
      const o = e.obj!;
      let pressed = playerTouches(g, e, 0.3) && (!g.side || g.player.grounded);
      if (!pressed) {
        for (const x of g.d.state.entities as Entity[]) {
          if (x === e || !x.alive || (x.kind !== "enemy" && !(x.kind === "object" && x.variant === "push_block"))) continue;
          if (x.kind === "enemy" && (x.flags & Flag.Flying)) continue;
          if (overlap(g, x, e, 0.3)) {
            pressed = true;
            break;
          }
        }
      }
      if (pressed !== !!o.on) {
        o.on = pressed;
        setAnim(e, pressed ? "on" : "off");
        evt(g, e, pressed ? "on" : "off");
        if (o.flag) setFlagValue(g, o.flag, pressed);
        if (pressed) countUse(g, e);
      }
    },
  },
  push_block: {
    init(g, e) {
      const o = e.obj!;
      o.sx ??= Math.floor(e.x);
      o.sy ??= Math.floor(g.side ? e.y - 0.5 : e.y);
      o.cx = o.sx;
      o.cy = o.sy;
      if (o.px !== undefined) {
        // Top view: a block left anywhere but on a plate is back at its start
        // when the player returns, so a block shoved into a corner never
        // blocks the puzzle for good (regional games have no saves to fall back on).
        if (g.side || plateAt(g, o.px, o.py)) {
          o.cx = o.px;
          o.cy = o.py;
        } else {
          persist(g, e, "px", o.sx);
          persist(g, e, "py", o.sy);
        }
      }
      o.stuck = false;
      e.w = e.h = 1;
      placeBlock(g, e);
      g.grid.set(o.cx, o.cy, Tile.Solid);
    },
    update(g, e) {
      const o = e.obj!;
      if (o.slide > 0) {
        o.slide -= g.dt;
        const f = 1 - Math.max(0, o.slide) / 0.2;
        e.x = o.fx + (o.cx + 0.5 - o.fx) * f;
        const ty = g.side ? o.cy + 1 : o.cy + 0.5;
        e.y = o.fy + (ty - o.fy) * f;
        if (o.slide <= 0) {
          g.grid.set(o.ox, o.oy, g.area.tiles[o.oy * g.area.w + o.ox]!);
          placeBlock(g, e);
          persist(g, e, "px", o.cx);
          persist(g, e, "py", o.cy);
          if (g.side && !g.grid.blocked(o.cx, o.cy + 1, 0) && g.grid.at(o.cx, o.cy + 1) !== Tile.OneWay) moveBlock(g, e, 0, 1);
          else if (!g.side) o.stuck = blockStuck(g, e);
        }
        return;
      }
      const p = g.player;
      if (o.stuck && resetBlock(g, e)) return;
      const mx = g.input.moveX;
      const my = g.side ? 0 : g.input.moveY;
      let dx = 0;
      let dy = 0;
      if (Math.abs(mx) >= Math.abs(my) && Math.abs(mx) > 0.5) dx = Math.sign(mx);
      else if (Math.abs(my) > 0.5) dy = Math.sign(my);
      const touching = (dx !== 0 || dy !== 0) && pushingInto(g, p, o.cx, o.cy, dx, dy);
      o.pushT = touching ? (o.pushT ?? 0) + g.dt : 0;
      if (o.pushT >= FEEL.pushHold) {
        o.pushT = 0;
        const nx = o.cx + dx;
        const ny = o.cy + dy;
        if (!g.grid.blocked(nx, ny, 0) && g.grid.at(nx, ny) !== Tile.Pit && !blockAt(g, nx, ny, e)) moveBlock(g, e, dx, dy);
      }
    },
    restore(g, e) {
      g.grid.set(e.obj!.cx, e.obj!.cy, Tile.Solid);
    },
  },
  breakable: {
    init(g, e) {
      const o = e.obj!;
      o.hittable = true;
      e.hp = e.maxHp = 1;
      solidBlock(g, e);
    },
    hit(g, e, dmg) {
      return damage(g, e, dmg, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    },
    restore: solidBlock,
    onBreak(g, e) {
      writeCells(g, e, null);
    },
  },
  checkpoint: {
    init(g, e) {
      const cp = g.d.checkpoint;
      setAnim(e, cp.area === g.area.id && Math.abs(cp.x - e.x) < 0.01 && Math.abs(cp.y - e.y) < 0.01 ? "on" : "off");
    },
    update(g, e) {
      if (!playerTouches(g, e, -0.6)) return;
      const cp = g.d.checkpoint;
      if (cp.area === g.area.id && cp.x === e.x && cp.y === e.y) {
        // The one the player already rests at (the start, or a save from before touches counted): touching
        // it counts once, so a stage that names it does not wait for a trip to another and back.
        if (!g.d.used[e.ref]) countUse(g, e);
        return;
      }
      setCheckpoint(g, e.x, e.y, true);
      for (const x of g.d.state.entities as Entity[]) if (x.variant === "checkpoint" && x !== e) setAnim(x, "off");
      setAnim(e, "on");
      evt(g, e, "on");
      // A checkpoint is used by touching it: that is its count toward an `activate` stage.
      countUse(g, e);
      g.signal("interact", e.ref, 0);
    },
  },
  sign: {
    init() {},
    canUse: () => true,
    use(g, e) {
      openSign(g, e.obj!.name || "Sign", e.obj!.text || "...");
      g.signal("interact", e.ref, 0);
    },
  },
  portal: {
    init(_g, e) {
      e.light = 2;
      setAnim(e, "on");
    },
    canUse: (g, e) => gateOpen(g, e.obj!.gate, e),
    use(g, e) {
      const o = e.obj!;
      const to = o.toArea || areaForRegion(g, o.text);
      if (!to) return;
      g.signal("interact", e.ref, 0);
      evt(g, e, "use");
      requestTransition(g, to, o.toAnchor || `from:${g.area.regionId}`);
    },
  },
  /**
   * A pickup object becomes a pickup entity (see spawnObject). A hidden one stays an object until it is
   * revealed; then this turns it into the item where it stood (the detective case: a clue a conversation
   * reveals was lying in plain sight from the start, so the clue order broke).
   */
  pickup: {
    init(g, e) {
      const item = e.obj?.item ?? "";
      const p = item ? spawnPickup(g, item, e.x, e.y, 1) : null;
      if (p && e.uid) p.uid = e.uid;
      if (p) lockPickup(g, p, e.obj?.gate);
      g.remove(e);
    },
  },
  altar: {
    init(_g, e) {
      setAnim(e, e.obj!.used ? "on" : "off");
    },
    // An altar takes its own item once; it also receives whatever an active
    // quest asks to be delivered to it, as often as the delivery needs.
    canUse: (g, e) => (!e.obj!.used && altarReady(g, e) && !deliveryWanted(g, e.ref, false)) || (gateOpen(g, e.obj!.gate, e) && deliveryWanted(g, e.ref)) || (!!e.obj!.used && altarAskedFor(g, e.ref)),
    use(g, e) {
      const o = e.obj!;
      if (deliveryWanted(g, e.ref)) {
        tryDeliver(g, e.ref);
        evt(g, e, "use");
        g.signal("interact", e.ref, 0);
        // The altar's own use (its item, its flag) follows once nothing more is owed to it.
        if (o.used || deliveryWanted(g, e.ref, false) || !altarReady(g, e)) return;
      }
      if (o.used) {
        evt(g, e, "use");
        countUse(g, e);
        g.signal("interact", e.ref, 0);
        return;
      }
      gateConsume(g, o.gate);
      if (o.item) {
        takeItem(g, o.item, 1);
        g.d.delivered[`${o.item}>${e.ref}`] = (g.d.delivered[`${o.item}>${e.ref}`] ?? 0) + 1;
      }
      persist(g, e, "used", true);
      setAnim(e, "on");
      evt(g, e, "use");
      e.light = 4;
      // Its flag is set on use, as the static solver and compile assume.
      if (o.flag) setFlagValue(g, o.flag, true);
      countUse(g, e);
      g.signal("interact", e.ref, 0);
    },
  },
  torch: {
    init(_g, e) {
      const o = e.obj!;
      if (o.lit === undefined) o.lit = !o.flag;
      o.hittable = true;
      lightTorch(e, o.lit);
    },
    canUse: (_g, e) => !e.obj!.lit,
    use(g, e) {
      igniteTorch(g, e);
      g.signal("interact", e.ref, 0);
    },
    hit(g, e, _dmg, element) {
      if (element !== "fire" || e.obj!.lit) return false;
      igniteTorch(g, e);
      return true;
    },
  },
  spikes: {
    init(_g, e) {
      e.team = Team.Hostile;
    },
    update(g, e) {
      if (playerTouches(g, e, 0.2)) hurtByHazard(g, e);
    },
  },
  saw: {
    init(g, e) {
      e.team = Team.Hostile;
      e.obj!.always = true;
      if (!e.obj!.path?.length) e.obj!.path = [{ x: e.x - 2, y: e.y }, { x: e.x + 2, y: e.y }];
      e.obj!.period ||= 3;
      void g;
    },
    update(g, e) {
      const o = e.obj!;
      const pos = pathPos(o.path, rhythm(g, e));
      e.x = pos.x;
      e.y = pos.y;
      e.dir += g.dt * 12;
      if (playerTouches(g, e, 0.25)) hurtByHazard(g, e);
    },
  },
  flame_jet: {
    init(g, e) {
      e.team = Team.Hostile;
      e.obj!.period ||= 3;
      e.obj!.len ??= 3;
      setAnim(e, "off");
      void g;
    },
    update(g, e) {
      const o = e.obj!;
      const u = rhythm(g, e);
      const tellAt = 0.5 - Math.max(FAIR.minTell, 0.5) / o.period; // warn at least 0.5 s before firing
      const dir = o.dir ?? (g.side ? -Math.PI / 2 : 0);
      const ox = e.x;
      const oy = g.side ? e.y - e.h / 2 : e.y;
      if (u >= tellAt && u < 0.5) {
        if (!e.telegraphs.length) startTell(e, g, "flame_jet", "rect", ox, oy, o.len, 0.8, dir, (0.5 - u) * o.period);
      } else if (u >= 0.5) {
        e.telegraphs.length = 0;
        if (e.anim !== "on") {
          setAnim(e, "on");
          evt(g, e, "on");
        }
        e.light = 2.5;
        // Damage along the jet.
        const p = g.player;
        const py = g.side ? p.y - p.h / 2 : p.y;
        const dx = p.x - ox;
        const dy = py - oy;
        const along = dx * Math.cos(dir) + dy * Math.sin(dir);
        const perp = Math.abs(-dx * Math.sin(dir) + dy * Math.cos(dir));
        if (along > -0.3 && along < o.len + 0.3 && perp < 0.4 + p.w / 2) hurtByHazard(g, e);
      } else if (e.anim !== "off") {
        setAnim(e, "off");
        e.light = 0;
        evt(g, e, "off");
      }
    },
  },
  crusher: {
    init(g, e) {
      const o = e.obj!;
      e.team = Team.Hostile;
      o.period ||= 3;
      if (o.travel > 0 && g.side) {
        // World convention: a crusher is placed where it lands, and props.h is how far it travels.
        e.h = 1;
        o.drop = o.travel;
        o.topY = e.y - o.travel;
        e.y = o.topY;
      } else {
        o.topY = e.y;
        o.drop = g.grid.castDist(e.x, e.y + 0.05, Math.PI / 2, 12, 0);
      }
    },
    update(g, e) {
      const o = e.obj!;
      const u = rhythm(g, e);
      // 0..0.55 rest at top, tell from 0.55, slam at 0.75, hold, rise from 0.85
      const tellStart = 0.75 - Math.max(FAIR.minTell, 0.45) / o.period;
      let off = 0;
      if (u >= tellStart && u < 0.75) {
        if (!e.telegraphs.length) startTell(e, g, "crusher", "rect", e.x, o.topY + o.drop / 2, o.drop, e.w, Math.PI / 2, (0.75 - u) * o.period);
      } else if (u >= 0.75 && u < 0.85) {
        e.telegraphs.length = 0;
        off = o.drop * Math.min(1, (u - 0.75) / 0.03);
        if (!o.slammed && off >= o.drop) {
          o.slammed = true;
          g.shake(0.2);
          evt(g, e, "on");
        }
      } else if (u >= 0.85) {
        o.slammed = false;
        off = o.drop * (1 - (u - 0.85) / 0.15);
      }
      e.y = o.topY + off;
      if (off > 0.2 && u < 0.85 && playerTouches(g, e, 0.1)) hurtByHazard(g, e);
    },
  },
  laser_gate: {
    init(g, e) {
      e.team = Team.Hostile;
      e.obj!.period ||= 0;
      void g;
    },
    update(g, e) {
      const o = e.obj!;
      let on: boolean;
      if (o.disabled) on = false;
      else if (o.flag) on = !g.d.state.flags[o.flag];
      else if (o.period > 0) {
        const u = rhythm(g, e);
        on = u >= 0.5;
        const tellAt = 0.5 - Math.max(FAIR.minTell, 0.45) / o.period;
        if (u >= tellAt && u < 0.5 && !e.telegraphs.length) startTell(e, g, "laser_gate", "rect", e.x, g.side ? e.y - e.h / 2 : e.y, Math.max(e.w, e.h), Math.min(e.w, e.h), e.w >= e.h ? 0 : Math.PI / 2, (0.5 - u) * o.period);
        if (on) e.telegraphs.length = 0;
      } else on = true;
      if (on !== (e.anim === "on")) {
        setAnim(e, on ? "on" : "off");
        evt(g, e, on ? "on" : "off");
      }
      e.light = on ? 1.5 : 0;
      if (on && playerTouches(g, e, 0.15)) hurtByHazard(g, e);
    },
  },
  moving_platform: {
    init(g, e) {
      const o = e.obj!;
      o.platform = true;
      o.always = true;
      o.t = o.t ?? 0;
      o.period ||= 4;
      // World convention: side-view platform positions and path points are the top-centre of the platform.
      if (g.side) topToFeet(e);
      if (!o.path?.length) o.path = [{ x: e.x, y: e.y }, { x: e.x + 4, y: e.y }];
      else if (g.side) o.path = o.path.map((p: { x: number; y: number }) => ({ x: p.x, y: p.y + e.h }));
      g.platforms.push(e);
    },
  },
  falling_platform: {
    init(g, e) {
      const o = e.obj!;
      o.platform = true;
      o.always = true;
      if (g.side) topToFeet(e);
      o.homeX = e.x;
      o.homeY = e.y;
      o.st = "idle";
      g.platforms.push(e);
    },
  },
  bounce_pad: {
    init() {},
    update(g, e) {
      const p = g.player;
      if (!playerTouches(g, e, 0)) return;
      if (g.side) {
        if (p.vy < 0) return;
        p.vy = -g.env.jumpSpeed * 1.45;
        p.grounded = false;
        g.d.pl.jumping = false;
        g.d.pl.airDash = 1;
        if (g.has("double_jump")) g.d.pl.airJumps = 1;
      } else {
        if ((e.obj!.cool ?? 0) > g.d.playTime) return;
        e.obj!.cool = g.d.playTime + 0.5;
        const a = e.obj!.dir ?? e.dir;
        const P = g.d.pl;
        P.dashT = 0.25;
        P.dashDirX = Math.cos(a);
        P.dashDirY = Math.sin(a);
      }
      setAnim(e, "on");
      g.emit({ t: "move_fx", fx: "bounce", id: e.id, x: e.x, y: e.y });
    },
  },
  ladder: {
    init(g, e) {
      writeCells(g, e, Tile.Ladder);
    },
    restore(g, e) {
      writeCells(g, e, Tile.Ladder);
    },
  },
  pylon: {
    init(g, e) {
      const o = e.obj!;
      o.hittable = !!o.hostile;
      o.always = true;
      // A guarded pylon is as sturdy as its region's tier (SIM_DEFEND; a stored game keeps the 40 it was verified with).
      const sturdy = !o.hostile && (g.spec.meta.sim ?? 1) >= SIM_DEFEND;
      e.hp = e.maxHp = o.hp ?? (sturdy ? t5(DEFEND_TARGET_HP, regionDifficulty(g)) : 40);
      e.light = 2;
      e.team = o.hostile ? Team.Hostile : Team.Neutral;
      setAnim(e, "on");
      void g;
    },
    update(g, e) {
      const o = e.obj!;
      if (o.hostile) return;
      // A defend target: hostile bodies touching it wear it down.
      if ((o.hurtT ?? 0) > g.d.playTime) return;
      for (const x of g.d.state.entities as Entity[]) {
        if (!x.alive || x.team !== Team.Hostile || x.dmg <= 0 || x.kind === "object") continue;
        if (overlap(g, x, e, 0)) {
          o.hurtT = g.d.playTime + 0.6;
          // The target of an active defend stage does not break: the stage starts again (logic/defend.ts).
          if (e.hp <= x.dmg && defendFalls(g, e)) break;
          damage(g, e, x.dmg, { source: x.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
          break;
        }
      }
    },
    hit(g, e, dmg) {
      if (!e.obj!.hostile) return false;
      return damage(g, e, dmg, { source: g.player.id, element: "none", kb: 0, dirX: 0, dirY: 0 });
    },
    onBreak(g, e) {
      e.light = 0;
    },
  },
  campfire: {
    init(_g, e) {
      e.light = 4;
      setAnim(e, "on");
    },
    canUse: () => true,
    use(g, e) {
      openCampfire(g, e);
      g.signal("interact", e.ref, 0);
    },
  },
};

/* --------------------------------------------------------- object helpers */

/** Side view: move an object placed by its top-centre so its y is the bottom of its box like every other entity. */
function topToFeet(e: Entity): void {
  if (e.obj!.placed) return;
  e.obj!.placed = true;
  e.y += e.h;
}

function staysOn(g: Game, e: Entity): boolean {
  const o = e.obj!;
  return !!o.on && !!o.flag && !g.spec.open && (g.spec.meta.sim ?? 1) >= SIM_SWITCH_STAYS && !!g.d.state.flags[o.flag]
    && !g.spec.objects.some((x) => x.id === e.ref)
    && !g.spec.quests.some((q) => q.stages.some((st) => st.objective.type === "activate" && st.objective.ref === e.ref));
}

function toggleSwitch(g: Game, e: Entity): void {
  const o = e.obj!;
  const on = !o.on;
  persist(g, e, "on", on);
  setAnim(e, on ? "on" : "off");
  evt(g, e, on ? "on" : "off");
  if (o.flag) setFlagValue(g, o.flag, on);
  if (on) countUse(g, e);
  g.signal("interact", e.ref, 0);
}

function lightTorch(e: Entity, lit: boolean): void {
  e.light = lit ? 4 : 0;
  setAnim(e, lit ? "on" : "off");
}

function igniteTorch(g: Game, e: Entity): void {
  persist(g, e, "lit", true);
  lightTorch(e, true);
  evt(g, e, "on");
  if (e.obj!.flag) setFlagValue(g, e.obj!.flag, true);
  countUse(g, e);
}

/** The altar's own use is possible: its gate is open and the player holds the item it takes. */
function altarReady(g: Game, e: Entity): boolean {
  const o = e.obj!;
  return gateOpen(g, o.gate, e) && (!o.item || (g.d.state.player.inventory[o.item] ?? 0) > 0);
}

/**
 * Object types whose use handler does not count itself (a switch, a plate, an altar and a torch count when
 * they turn on; a checkpoint when it is touched; a breakable and a pylon when they break). Every object a
 * stage may name counts toward an `activate` objective: "Use the Den Door Portal" or "Open the Shore Chest"
 * would otherwise never end.
 */
const COUNTS_ON_USE = new Set(["chest", "door", "sign", "portal", "campfire"]);

/** Count a use toward `activate` objectives, by object id and by type. */
function countUse(g: Game, e: Entity): void {
  g.d.used[e.ref] = (g.d.used[e.ref] ?? 0) + 1;
  if (e.ref !== e.variant) g.d.used[e.variant] = (g.d.used[e.variant] ?? 0) + 1;
}

function placeBlock(g: Game, e: Entity): void {
  const o = e.obj!;
  e.x = o.cx + 0.5;
  e.y = g.side ? o.cy + 1 : o.cy + 0.5;
}

function moveBlock(g: Game, e: Entity, dx: number, dy: number): void {
  const o = e.obj!;
  o.ox = o.cx;
  o.oy = o.cy;
  o.fx = e.x;
  o.fy = e.y;
  o.cx += dx;
  o.cy += dy;
  o.slide = 0.2;
  g.grid.set(o.cx, o.cy, Tile.Solid);
  evt(g, e, "use");
}

/** Top view: a pressure plate covers cell (cx, cy). */
function plateAt(g: Game, cx: number, cy: number): boolean {
  for (const sp of g.area.spawns) {
    if (sp.kind !== "object" || Math.floor(sp.x) !== cx || Math.floor(sp.y) !== cy) continue;
    const type = sp.objectType ?? g.spec.objects.find((o) => o.id === sp.ref)?.type ?? sp.ref;
    if (type === "pressure_plate") return true;
  }
  return false;
}

export const blockHolds = (g: Game, plate: Entity): boolean =>
  (g.d.state.entities as Entity[]).some((x) => x.alive && x.kind === "object" && x.variant === "push_block" && overlap(g, x, plate, 0.3));

export function blockReaches(g: Game, block: Entity, plate: Entity): boolean {
  if (g.side) return true;
  const o = block.obj!;
  const to = new Set([Math.floor(plate.y) * g.area.w + Math.floor(plate.x)]);
  return pushReaches(g, block, o.cx, o.cy, to) || pushReaches(g, block, o.sx, o.sy, to);
}

/**
 * Top view: the block rests off every plate, the area has a plate, and no
 * sequence of pushes brings the block onto one (a push needs the cell ahead
 * free and the cell behind standable, as for the player). Such a block can
 * never help again where it stands, so it goes back to its start cell.
 */
function blockStuck(g: Game, e: Entity): boolean {
  const o = e.obj!;
  const plates = new Set<number>();
  const w = g.area.w;
  for (const x of g.d.state.entities as Entity[]) if (x.alive && x.variant === "pressure_plate") plates.add(Math.floor(x.y) * w + Math.floor(x.x));
  if (!plates.size) return false;
  return !pushReaches(g, e, o.cx, o.cy, plates);
}

function pushReaches(g: Game, e: Entity, bx: number, by: number, plates: Set<number>): boolean {
  const o = e.obj!;
  const w = g.area.w;
  const start = by * w + bx;
  if (plates.has(start)) return true;
  const free = (x: number, y: number) => (x === o.cx && y === o.cy) || (!g.grid.blocked(x, y, 0) && g.grid.at(x, y) !== Tile.Pit && !blockAt(g, x, y, e));
  const seen = new Set<number>([start]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i]!;
    const cx = c % w;
    const cy = (c - cx) / w;
    for (const [dx, dy] of PUSH_DIRS) {
      const n = (cy + dy) * w + cx + dx;
      if (seen.has(n) || !free(cx + dx, cy + dy) || !free(cx - dx, cy - dy)) continue;
      if (plates.has(n)) return true;
      seen.add(n);
      queue.push(n);
    }
  }
  return false;
}

const PUSH_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** Slide a stuck block back to its start cell once the player has stepped away and the cell is clear. */
function resetBlock(g: Game, e: Entity): boolean {
  const o = e.obj!;
  const p = g.player;
  const far = FEEL.pushResetDistance;
  if (p.alive && Math.hypot(p.x - e.x, p.y - e.y) < far) return false;
  if (Math.abs(p.x - (o.sx + 0.5)) < 1 && Math.abs(p.y - (o.sy + 0.5)) < 1) return false;
  if (g.grid.blocked(o.sx, o.sy, 0) || blockAt(g, o.sx, o.sy, e)) return false;
  g.grid.set(o.cx, o.cy, g.area.tiles[o.cy * g.area.w + o.cx]!);
  o.cx = o.sx;
  o.cy = o.sy;
  o.stuck = false;
  o.pushT = 0;
  g.grid.set(o.cx, o.cy, Tile.Solid);
  placeBlock(g, e);
  persist(g, e, "px", o.cx);
  persist(g, e, "py", o.cy);
  evt(g, e, "use");
  g.emit({ t: "toast", text: "The block was stuck, so it slid back to where it started." });
  return true;
}

function blockAt(g: Game, cx: number, cy: number, self: Entity): boolean {
  for (const x of g.d.state.entities as Entity[]) {
    if (x !== self && x.variant === "push_block" && x.obj && x.obj.cx === cx && x.obj.cy === cy) return true;
  }
  return false;
}

function pushingInto(g: Game, p: Entity, cx: number, cy: number, dx: number, dy: number): boolean {
  if (!p.alive) return false;
  const top = g.side ? p.y - p.h : p.y - p.h / 2;
  const bot = g.side ? p.y : p.y + p.h / 2;
  if (dx !== 0) {
    const edge = dx > 0 ? p.x + p.w / 2 : p.x - p.w / 2;
    const face = dx > 0 ? cx : cx + 1;
    return Math.abs(edge - face) < 0.08 && bot > cy + 0.05 && top < cy + 1 - 0.05;
  }
  const edge = dy > 0 ? bot : top;
  const face = dy > 0 ? cy : cy + 1;
  return Math.abs(edge - face) < 0.08 && p.x + p.w / 2 > cx + 0.05 && p.x - p.w / 2 < cx + 1 - 0.05;
}

/** Spawn region id -> first area of that region. */
export function areaForRegion(g: Game, region: string): string {
  if (!region) return "";
  if (g.world.areas[region]) return region;
  for (const id in g.world.areas) if (g.world.areas[id]!.regionId === region) return id;
  return "";
}

/* -------------------------------------------------------------- lifecycle */

export function spawnObject(g: Game, sp: Spawn): Entity | null {
  const def: WorldObject | undefined = sp.objectType ? undefined : g.spec.objects.find((o) => o.id === sp.ref);
  const type = def?.type ?? sp.objectType ?? sp.ref;
  const props = sp.props ?? {};
  if (type === "pickup") {
    const item = props.item ?? def?.item ?? "";
    // A hidden pickup waits, as a hidden object, for its reveal (the pickup impl's init turns it into the item).
    // One that nothing in the game reveals lies in the open as it always did: "hidden" was the model's word for
    // tucked away, and waiting for a reveal that never comes would take the item out of the game (a stored
    // peaceful garden needed its Hidden Moonseed to open the Moon Terrace).
    const waits = (props.hidden ?? def?.hidden ?? false) && revealed(g).has(def?.id ?? sp.ref) && !(sp.uid && memory(g, g.area.id).objs[sp.uid]?.revealed);
    if (!waits) {
      const e = item ? spawnPickup(g, item, sp.x, sp.y, 1) : null;
      if (e) lockPickup(g, e, props.gate ?? def?.gate);
      return e;
    }
  }
  const impl = OBJECT_IMPLS[type];
  if (!impl) {
    g.warnOnce(`obj:${type}`, `unknown object type "${type}" skipped`);
    return null;
  }
  const isPlat = type === "moving_platform" || type === "falling_platform";
  const w = props.w ?? (isPlat ? 3 : type === "door" && g.side ? 1 : 1);
  const h = props.h ?? (isPlat ? 0.5 : type === "door" && g.side ? 3 : 1);
  const e = g.newEntity("object", def?.id ?? sp.ref ?? type, sp.x, sp.y, w, h);
  e.variant = type;
  e.team = Team.Neutral;
  e.collide = false;
  e.uid = sp.uid;
  e.scale = def?.look?.scale ?? 1;
  const gate = (props.gate ?? def?.gate) as GateSpec | undefined;
  e.obj = {
    type, gate: gate ? { kind: gate.kind, ref: gate.ref ?? "", n: gate.n ?? 1 } : null, item: props.item ?? def?.item ?? "",
    flag: props.flag ?? def?.flag ?? "", text: props.text ?? def?.text ?? "", name: def?.name ?? "",
    toArea: props.toArea ?? "", toAnchor: props.toAnchor ?? "", path: props.path ? props.path.map((p) => ({ x: p.x, y: p.y })) : null,
    period: props.period ?? 0, dir: props.dir, offset: (sp.x * 0.37 + sp.y * 0.11) % 3, secret: false,
    travel: type === "crusher" ? props.h ?? 0 : 0,
    sealRoom: type === "door" ? sp.room ?? "" : "",
  };
  if (type === "chest" && g.area.rooms.find((r) => r.id === sp.room)?.beat === "secret") e.obj.secret = true;
  if (props.dir !== undefined) e.dir = props.dir;
  const saved = sp.uid ? memory(g, g.area.id).objs[sp.uid] : undefined;
  if (saved) Object.assign(e.obj, saved);
  const hidden = props.hidden ?? def?.hidden ?? false;
  if (hidden && !e.obj.revealed) {
    setFlag(e, Flag.Hidden, true);
    e.obj.hidden = true;
  }
  if (e.obj.broken) {
    g.remove(e);
    return null;
  }
  if (!e.obj.hidden) impl.init(g, e);
  return e;
}

/** Make a hidden object appear (the "reveal" action). */
export function revealObject(g: Game, e: Entity): void {
  if (!e.obj?.hidden) return;
  e.obj.hidden = false;
  persist(g, e, "revealed", true);
  setFlag(e, Flag.Hidden, false);
  OBJECT_IMPLS[e.variant]?.init(g, e);
  evt(g, e, "open");
}

export function restoreObject(g: Game, e: Entity): void {
  if (e.obj?.hidden) return;
  OBJECT_IMPLS[e.variant]?.restore?.(g, e);
}

export function hitObject(g: Game, e: Entity, dmg: number, element: string, _source: number): boolean {
  if (!e.alive || e.obj?.hidden) return false;
  return OBJECT_IMPLS[e.variant]?.hit?.(g, e, dmg, element) ?? false;
}

/** Called by kill() for objects with health (breakables, pylons). */
export function objectBroken(g: Game, e: Entity, _killer: number): void {
  const o = e.obj;
  if (!o) {
    g.remove(e);
    return;
  }
  OBJECT_IMPLS[e.variant]?.onBreak?.(g, e);
  countUse(g, e);
  persist(g, e, "broken", true);
  if (e.uid) memory(g, g.area.id).gone.push(e.uid);
  evt(g, e, "break");
  if (o.item) spawnPickup(g, o.item, e.x, e.y - (g.side ? 0.3 : 0), 1);
  g.remove(e);
  // Regional games only: in an open world the extra signal (a quest pass in the tick an object breaks) shifted
  // how published worlds play (round B's ringside couriers, mission valve_locks); missions there read a
  // broken object by polling (open/missions/fails.ts).
  if (!g.spec.open) g.signal("object_destroyed", e.ref, 0);
}

/** Force a door or object open or closed (rule actions). */
export function forceObject(g: Game, e: Entity, open: boolean): void {
  if (e.variant === "door") {
    persist(g, e, "forced", open ? "open" : "close");
    setDoor(g, e, doorShouldOpen(g, e));
  } else if (e.variant === "chest" && open) OBJECT_IMPLS.chest!.use!(g, e);
  else if (e.variant === "laser_gate") persist(g, e, "disabled", open);
  else if (e.variant === "switch") {
    if (!!e.obj!.on !== open) toggleSwitch(g, e);
  } else if (e.variant === "torch") {
    if (open && !e.obj!.lit) igniteTorch(g, e);
  } else setAnim(e, open ? "open" : "closed");
}

/* ---------------------------------------------------------------- update */

export function updatePlatform(g: Game, e: Entity): void {
  const o = e.obj!;
  if (!e.alive) return;
  const dt = g.dt;
  let nx = e.x;
  let ny = e.y;
  if (e.variant === "moving_platform") {
    o.t += dt;
    const pos = pathPos(o.path, (o.t % o.period) / o.period);
    nx = pos.x;
    ny = pos.y;
  } else {
    const riding = g.player.groundRef === e.id;
    if (o.st === "idle" && riding) {
      o.st = "shake";
      o.t = 0;
      setAnim(e, "tell");
    } else if (o.st === "shake") {
      o.t += dt;
      nx = o.homeX + Math.sin(o.t * 60) * 0.04;
      if (o.t >= 0.45) {
        o.st = "fall";
        o.t = 0;
        o.vy = 0;
        nx = o.homeX;
      }
    } else if (o.st === "fall") {
      o.t += dt;
      o.vy = Math.min(15, o.vy + g.env.gravity * dt);
      ny = e.y + o.vy * dt;
      if (o.t > 2.5 || ny > g.area.h + 4) {
        o.st = "gone";
        o.t = 0;
        setAnim(e, "hidden");
        e.alive = false;
      }
    }
    if (o.st === "gone") return;
  }
  const dx = nx - e.x;
  const dy = ny - e.y;
  e.ai.dy = dy;
  e.x = nx;
  e.y = ny;
  if (dx === 0 && dy === 0) return;
  carry(g, e, g.player, dx, dy);
  for (const r of g.d.state.entities as Entity[]) if (r.kind === "enemy" && r.groundRef === e.id) carry(g, e, r, dx, dy);
}

/** Move a rider with its platform, keeping it glued to the top surface. */
function carry(g: Game, plat: Entity, r: Entity, dx: number, dy: number): void {
  if (r.groundRef !== plat.id) return;
  const hits = moveBody(g.grid, null, r, dx, dy < 0 ? dy : 0, 0);
  if (!(hits & HIT_U)) r.y = plat.y - plat.h;
  r.groundRef = plat.id;
}

/** Falling platforms come back a few seconds after they fall. */
function respawnPlatform(g: Game, e: Entity): void {
  const o = e.obj!;
  if (o.st !== "gone") return;
  o.t += g.dt;
  if (o.t >= 3) {
    o.st = "idle";
    e.x = o.homeX;
    e.y = o.homeY;
    e.alive = true;
    setAnim(e, "spawn");
  }
}

export function updateObject(g: Game, e: Entity): void {
  if (e.kind === "pickup") return updatePickup(g, e);
  if (e.kind === "npc") return;
  const o = e.obj;
  if (!o || o.hidden) return;
  if (e.variant === "falling_platform" && o.st === "gone") return respawnPlatform(g, e);
  OBJECT_IMPLS[e.variant]?.update?.(g, e);
}

function lockPickup(g: Game, e: Entity, gate: { kind: string; ref?: string; n?: number } | null | undefined): void {
  if (gate && pickupsGated(g.spec)) e.obj!.gate = { kind: gate.kind, ref: gate.ref ?? "", n: gate.n ?? 1 };
}

export const pickupPull = (g: Game): number => (g.has("magnet") ? FEEL.magnetRange : 1.6) * (1 + (g.mods.pickup_range ?? 0) / 100);

const PICKUP_TELL = 1.6;

function updatePickup(g: Game, e: Entity): void {
  const p = g.player;
  if (!p.alive) return;
  const o = e.obj!;
  if (o.delay > 0) {
    o.delay -= g.dt;
    return;
  }
  const py = g.side ? p.y - p.h / 2 : p.y;
  const ey = g.side ? e.y - e.h / 2 : e.y;
  const dx = p.x - e.x;
  const dy = py - ey;
  const d = Math.hypot(dx, dy);
  const range = FEEL.pickupRange * (1 + (g.mods.pickup_range ?? 0) / 100);
  const magnet = pickupPull(g);
  if (o.gate && !gateOpen(g, o.gate, e)) {
    if (d > PICKUP_TELL * 2) o.told = false;
    else if (d < PICKUP_TELL && !o.told) {
      o.told = true;
      g.emit({ t: "hint", about: "locked", text: pickupNeed(g, o.gate, e.ref) });
    }
    return;
  }
  if (d < range) {
    gateConsume(g, o.gate);
    g.remove(e);
    if (e.uid) memory(g, g.area.id).gone.push(e.uid);
    giveItem(g, e.ref, o.n ?? 1, { x: e.x, y: ey });
    return;
  }
  if (d < magnet) {
    const sp = 10 + (magnet - d) * 4;
    e.x += (dx / d) * sp * g.dt;
    e.y += (dy / d) * sp * g.dt;
  } else if (g.side && o.fall) {
    // Dropped loot falls to the ground.
    e.vy = Math.min(14, e.vy + 30 * g.dt);
    e.mask = 16;
    const hits = moveBody(g.grid, g.platforms, e, 0, e.vy * g.dt, 0);
    if (hits & HIT_D) o.fall = false;
  }
}

/* --------------------------------------------------------------- interact */

/** Choose what the player could use now (Flag.Interactable) and use it on a buffered Interact. */
/**
 * Open worlds (#16): what the player is sent to wins the E press whenever it is in reach (the guide's
 * line says "walk up to her and press E", so E must be hers even with someone else standing nearer: in
 * a round B game another person a step closer took E for two minutes). Then people, then objects, with
 * signs last, as weights on the squared distance, so among those something much nearer still wins.
 * Regional games keep the plain nearest-first choice.
 */
function openPull(e: Entity, goal: number): number {
  if (e.id === goal) return 0;
  if (e.kind === "npc") return 0.5;
  return e.variant === "sign" ? 3 : 1;
}

/** The entity the guide or an active quest's target points at in this area, -1 for none. */
export function goalEntity(g: Game): number {
  const s = g.d.state;
  const t = s.guide?.target;
  if (t?.entity !== undefined && t.area === g.area.id) return t.entity;
  for (const v of s.quests) if (v.state === "active" && v.target?.entity !== undefined && v.target.area === g.area.id) return v.target.entity;
  return -1;
}

export function interactPass(g: Game): void {
  const p = g.player;
  const P = g.d.pl;
  let best: Entity | null = null;
  let bd = Infinity;
  const look = g.input.look !== undefined && Number.isFinite(g.input.look) && !g.side ? g.input.look : undefined;
  // #28: between people in reach, the one the next step is about answers (regional games; the
  // open world's prompt stack orders its own choices).
  const wanted = g.spec.open ? -1 : g.d.state.guide?.target?.entity ?? -1;
  const stepPress = (g.spec.meta.sim ?? 1) >= SIM_STEP_PRESS;
  const list = g.d.state.entities as Entity[];
  const goal = g.spec.open ? goalEntity(g) : -1;
  for (let i = 0; i < list.length; i++) {
    const e = list[i]!;
    if (e.flags & Flag.Interactable) e.flags &= ~Flag.Interactable;
    if (!e.active || !e.alive || (e.kind !== "object" && e.kind !== "npc")) continue;
    if (Math.abs(e.x - p.x) > 3 || Math.abs(e.y - p.y) > 3) continue;
    if (!playerNear(g, e, FEEL.interactRange)) continue;
    let ok: boolean;
    if (e.kind === "npc") ok = true;
    else {
      if (e.obj?.hidden) continue;
      const impl = OBJECT_IMPLS[e.variant];
      ok = !!impl?.use && (impl.canUse?.(g, e) ?? true);
    }
    if (!ok) continue;
    let d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
    // F1: with a chase or first-person camera, what is in front wins over what is nearer beside or behind.
    if (look !== undefined) d *= 1 + 2 * (1 - (d > 1e-6 ? ((e.x - p.x) * Math.cos(look) + (e.y - p.y) * Math.sin(look)) / Math.sqrt(d) : 1));
    if (e.id === wanted && (stepPress || e.kind === "npc")) d = -1;
    if (g.spec.open) d *= openPull(e, goal);
    if (d < bd) {
      bd = d;
      best = e;
    }
  }
  if (!best || !p.alive) return;
  best.flags |= Flag.Interactable;
  if (!g.d.seenInteract) {
    g.d.seenInteract = true;
    g.hint("interact", interactText(g, best));
  }
  if (P.interactBuf > 0 && P.dashT <= 0) {
    P.interactBuf = 0;
    if (best.kind === "npc") interactNpc(g, best);
    else {
      // Counted first, so the handler's own "interact" signal already sees it.
      if (COUNTS_ON_USE.has(best.variant)) countUse(g, best);
      OBJECT_IMPLS[best.variant]!.use!(g, best);
    }
  }
}

export { kill };

const REVEALED = new WeakMap<object, Set<string>>();
/** Object ids some `reveal` action of the spec names (rules, quest stages and rewards, conversations). */
function revealed(g: Game): Set<string> {
  let set = REVEALED.get(g.spec);
  if (set) return set;
  set = new Set<string>();
  const add = (acts: readonly { do: string; ref: string }[] | undefined) => { for (const a of acts ?? []) if (a.do === "reveal" && a.ref) set!.add(a.ref); };
  for (const r of g.spec.rules) add(r.do);
  for (const q of g.spec.quests) { add(q.rewards); for (const st of q.stages) { add(st.then); add(st.begin); } }
  for (const d of g.spec.dialogues) for (const n of d.nodes) { add(n.do); for (const c of n.choices) add(c.do); }
  REVEALED.set(g.spec, set);
  return set;
}
