import { DEFEND_TARGET_HP, FAIR, Flag, SIM_DEFEND, SIM_SWITCH_STAYS, SIDE, t5, Tile, TOP, SIM_STEP_PRESS, type Spawn, type WorldObject } from "@gen/spec";
import type { Entity } from "../entity";
import { setAnim, setFlag, Team } from "../entity";
import { FEEL } from "../feel";
import type { Game } from "../game";
import { hazardDamage } from "../stats";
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
  canUse?(g: Game, e: Entity): boolean;
  use?(g: Game, e: Entity): void;
  hit?(g: Game, e: Entity, dmg: number, element: string): boolean;
  restore?(g: Game, e: Entity): void;
  onBreak?(g: Game, e: Entity): void;
}

function persist(g: Game, e: Entity, key: string, value: unknown): void {
  e.obj![key] = value;
  if (!e.uid) return;
  const m = memory(g, g.area.id);
  (m.objs[e.uid] ??= {})[key] = value;
}

function evt(g: Game, e: Entity, state: "open" | "close" | "on" | "off" | "break" | "use"): void {
  g.emit({ t: "object", id: e.id, ref: e.ref, type: e.variant, state, x: e.x, y: g.side ? e.y - e.h / 2 : e.y });
}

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

function hurtByHazard(g: Game, e: Entity): void {
  const p = g.player;
  const dx = p.x - e.x;
  hurtPlayer(g, e.obj!.dmg ?? hazardDamage(g.spec, g.d.state.player.maxHp, g.balance), { source: e.id, element: e.element, kb: 6, dirX: Math.sign(dx) || 1, dirY: g.side ? 0 : Math.sign(p.y - e.y), kind: "contact" });
}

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

function rhythm(g: Game, e: Entity): number {
  const period = e.obj!.period || 3;
  return ((g.d.playTime - (g.d.still ?? 0) + (e.obj!.offset ?? 0)) % period) / period;
}

function doorShouldOpen(g: Game, e: Entity): boolean {
  const o = e.obj!;
  if (o.sealed) {
    const room = o.sealRoom ? g.area.rooms.find((r) => r.id === o.sealRoom) : undefined;
    return !!room && outsideDoor(g, e, room) && !!o.open;
  }
  if (o.forced === "open") return true;
  if (o.forced === "close") return false;
  if (o.unlocked) return true;
  if (!o.gate) return !!o.opened || !!o.sealRoom;
  return gateOpen(g, o.gate, e);
}

function setDoor(g: Game, e: Entity, open: boolean): void {
  const o = e.obj!;
  if (o.open === open) return;
  if (!open && playerTouches(g, e, 0)) return;
  o.open = open;
  writeCells(g, e, open ? null : Tile.Solid);
  setAnim(e, open ? "open" : "closed");
  evt(g, e, open ? "open" : "close");
}

export function setDoorSealed(g: Game, e: Entity, sealed: boolean): void {
  e.obj!.sealed = sealed;
  setDoor(g, e, doorShouldOpen(g, e));
}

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
      o.open = !doorShouldOpen(g, e);
      setDoor(g, e, doorShouldOpen(g, e));
    },
    update(g, e) {
      const o = e.obj!;
      if (!o.open && o.gate?.kind === "key" && !o.unlocked && !o.sealed && gateOpen(g, o.gate, e) && playerNear(g, e, 0.6)) {
        gateConsume(g, o.gate);
        persist(g, e, "unlocked", true);
        countUse(g, e);
        g.signal("interact", e.ref, 0);
      }
      setDoor(g, e, doorShouldOpen(g, e));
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
    update(g, e) {
      const o = e.obj!;
      if (!o.clock || !o.on) return;
      o.left = (o.left ?? o.clock.on) - g.dt;
      if (o.left <= 0) toggleSwitch(g, e);
    },
    use(g, e) {
      if (!staysOn(g, e)) pressSwitch(g, e);
    },
    hit(g, e) {
      if (staysOn(g, e)) return false;
      if ((e.obj!.hitT ?? 0) > g.d.playTime) return false;
      e.obj!.hitT = g.d.playTime + 0.4;
      pressSwitch(g, e);
      return true;
    },
  },
  pressure_plate: {
    init(_g, e) {
      setAnim(e, "off");
    },
    update(g, e) {
      const o = e.obj!;
      if (o.keep && o.on) return;
      let pressed = playerTouches(g, e, 0.3) && (!g.side || g.player.grounded) && !(o.heavy && !bears(g));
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
      if (o.clock && !pressed && o.on) {
        o.left = (o.left ?? o.clock.on) - g.dt;
        if (o.left > 0) pressed = true;
      } else if (pressed) delete o.left;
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
          if (looseBlock(g, e)) moveBlock(g, e, 0, g.flipped ? -1 : 1);
          else if (!g.side) o.stuck = blockStuck(g, e);
        }
        return;
      }
      if (g.spec.signature && looseBlock(g, e)) return moveBlock(g, e, 0, g.flipped ? -1 : 1);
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
        if (!g.d.used[e.ref]) countUse(g, e);
        return;
      }
      setCheckpoint(g, e.x, e.y, true);
      for (const x of g.d.state.entities as Entity[]) if (x.variant === "checkpoint" && x !== e) setAnim(x, "off");
      setAnim(e, "on");
      evt(g, e, "on");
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
    canUse: (g, e) => (!e.obj!.used && altarReady(g, e) && !deliveryWanted(g, e.ref, false)) || (gateOpen(g, e.obj!.gate, e) && deliveryWanted(g, e.ref)) || (!!e.obj!.used && altarAskedFor(g, e.ref)),
    use(g, e) {
      const o = e.obj!;
      if (deliveryWanted(g, e.ref)) {
        tryDeliver(g, e.ref);
        evt(g, e, "use");
        g.signal("interact", e.ref, 0);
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
      const tellAt = 0.5 - Math.max(FAIR.minTell, 0.5) / o.period;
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
        p.vy = -g.jumpSpeed * 1.45;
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
      if ((o.hurtT ?? 0) > g.d.playTime) return;
      for (const x of g.d.state.entities as Entity[]) {
        if (!x.alive || x.team !== Team.Hostile || x.dmg <= 0 || x.kind === "object") continue;
        if (overlap(g, x, e, 0)) {
          o.hurtT = g.d.playTime + 0.6;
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

function topToFeet(e: Entity): void {
  if (e.obj!.placed) return;
  e.obj!.placed = true;
  e.y += e.h;
}

function staysOn(g: Game, e: Entity): boolean {
  const o = e.obj!;
  if (o.clock) return false;
  if (o.keep) return !!o.on;
  return !!o.on && !!o.flag && !g.spec.open && (g.spec.meta.sim ?? 1) >= SIM_SWITCH_STAYS && !!g.d.state.flags[o.flag]
    && !g.spec.objects.some((x) => x.id === e.ref)
    && !g.spec.quests.some((q) => q.stages.some((st) => st.objective.type === "activate" && st.objective.ref === e.ref));
}

const bears = (g: Game): boolean => g.player.h >= (g.side ? SIDE.bodyH : TOP.bodyH) - 0.01;

function pressSwitch(g: Game, e: Entity): void {
  const o = e.obj!;
  if (!o.clock || !o.on) return toggleSwitch(g, e);
  o.left = o.clock.on;
  evt(g, e, "use");
}

function letGo(g: Game, flag: string): void {
  for (const x of g.d.state.entities as Entity[]) if (x.variant === "pressure_plate" && x.obj?.flag === flag && x.obj.on) x.obj.left = 0;
}

function toggleSwitch(g: Game, e: Entity): void {
  const o = e.obj!;
  if (o.clock) delete o.left;
  const on = !o.on;
  persist(g, e, "on", on);
  setAnim(e, on ? "on" : "off");
  evt(g, e, on ? "on" : "off");
  if (o.flag) setFlagValue(g, o.flag, on);
  if (on) countUse(g, e);
  if (on && o.cuts) letGo(g, o.cuts);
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

function altarReady(g: Game, e: Entity): boolean {
  const o = e.obj!;
  return gateOpen(g, o.gate, e) && (!o.item || (g.d.state.player.inventory[o.item] ?? 0) > 0);
}

const COUNTS_ON_USE = new Set(["chest", "door", "sign", "portal", "campfire"]);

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

function looseBlock(g: Game, e: Entity): boolean {
  if (!g.side) return false;
  const { cx, cy } = e.obj!;
  if (g.flipped) return cy > 1 && !g.grid.blocked(cx, cy - 1, 0) && !blockAt(g, cx, cy - 1, e);
  return !g.grid.blocked(cx, cy + 1, 0) && g.grid.at(cx, cy + 1) !== Tile.OneWay;
}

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
  g.emit({ t: "toast", text: "The block slid back to its start." });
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

export function areaForRegion(g: Game, region: string): string {
  if (!region) return "";
  if (g.world.areas[region]) return region;
  for (const id in g.world.areas) if (g.world.areas[id]!.regionId === region) return id;
  return "";
}

export function spawnObject(g: Game, sp: Spawn): Entity | null {
  const def: WorldObject | undefined = sp.objectType ? undefined : g.spec.objects.find((o) => o.id === sp.ref);
  const type = def?.type ?? sp.objectType ?? sp.ref;
  const props = sp.props ?? {};
  if (type === "pickup") {
    const item = props.item ?? def?.item ?? "";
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
  for (const k of ["clock", "keep", "heavy", "cuts"] as const) if (props[k]) e.obj[k] = props[k];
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

export const writeObjectCells = writeCells;

export function hitObject(g: Game, e: Entity, dmg: number, element: string, _source: number): boolean {
  if (!e.alive || e.obj?.hidden) return false;
  return OBJECT_IMPLS[e.variant]?.hit?.(g, e, dmg, element) ?? false;
}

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
  if (!g.spec.open) g.signal("object_destroyed", e.ref, 0);
}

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

function carry(g: Game, plat: Entity, r: Entity, dx: number, dy: number): void {
  if (r.groundRef !== plat.id) return;
  const hits = moveBody(g.grid, null, r, dx, dy < 0 ? dy : 0, 0);
  if (!(hits & HIT_U)) r.y = plat.y - plat.h;
  r.groundRef = plat.id;
}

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
    e.vy = Math.min(14, e.vy + 30 * g.dt);
    e.mask = 16;
    const hits = moveBody(g.grid, g.platforms, e, 0, e.vy * g.dt, 0);
    if (hits & HIT_D) o.fall = false;
  }
}

function openPull(e: Entity, goal: number): number {
  if (e.id === goal) return 0;
  if (e.kind === "npc") return 0.5;
  return e.variant === "sign" ? 3 : 1;
}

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
      if (COUNTS_ON_USE.has(best.variant)) countUse(g, best);
      OBJECT_IMPLS[best.variant]!.use!(g, best);
    }
  }
}

export { kill };

const REVEALED = new WeakMap<object, Set<string>>();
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
