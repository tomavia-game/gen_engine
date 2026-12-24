/**
 * Rooms: which room the player is in, entity activation (dormant outside the
 * player's room and view), ambush spawns, seal rooms, arena locks and the
 * camera target and bounds.
 */
import { SIM_ROOM_CLEARED, type Room } from "@gen/spec";
import type { Entity } from "./entity";
import { Team } from "./entity";
import { FEEL } from "./feel";
import type { Game } from "./game";
import { memory, spawnFrom } from "./area";
import { setDoorSealed } from "./objects";
import { queueHint } from "./guide/hints";
import { openActive } from "./open/systems";

function findRoom(g: Game, id: string): Room | undefined {
  return id ? g.area.rooms.find((r) => r.id === id) : undefined;
}

export function hostilesIn(g: Game, roomId: string, ids?: number[]): number {
  // Only the room's foes still inside it count: one that wandered or fled out
  // through a doorway before the room sealed is beyond reach of a player shut
  // in, and would keep the room sealed for good.
  const r = g.area.rooms.find((x) => x.id === roomId)?.rect;
  let n = 0;
  for (const e of g.d.state.entities as Entity[]) {
    if (!e.alive || e.team !== Team.Hostile || (e.kind !== "enemy" && e.kind !== "boss") || e.room !== roomId || e.ai.sentBy) continue;
    if (r && (e.x < r.x - 1 || e.x > r.x + r.w + 1 || e.y < r.y - 1 || e.y > r.y + r.h + 1)) continue;
    n++;
    ids?.push(e.id);
  }
  return n;
}

function isWaveRegion(g: Game): boolean {
  return !!g.spec.regions.find((r) => r.id === g.area.regionId)?.waves;
}

function enterRoom(g: Game, room: Room): void {
  const mem = memory(g, g.area.id);
  mem.woke ??= [];
  if (!isWaveRegion(g) || room.beat !== "waves") {
    for (const sp of g.area.spawns) {
      if (!sp.dormant || sp.room !== room.id || mem.gone.includes(sp.uid) || mem.woke.includes(sp.uid)) continue;
      // A boss held for the waves (worldgen top/arena.ts) arrives with the last wave (logic/waves.ts), not on entry (review B3).
      if (sp.kind === "boss" && isWaveRegion(g)) continue;
      mem.woke.push(sp.uid);
      const e = spawnFrom(g, sp, true);
      if (e) e.room = room.id;
    }
  }
  trySeal(g, room);
}

/**
 * Seal a room with live enemies once the player is properly inside: not
 * standing in or beside one of its doorways (a room's rect may include the
 * doorway cells, and a door must never shut the player out of its room).
 */
function trySeal(g: Game, room: Room): void {
  if (g.d.sealed.includes(room.id) || !(room.seal || hasRoomDoor(g, room.id)) || hostilesIn(g, room.id) === 0) return;
  // A room that seals until its enemies die must not trap a player who cannot hurt them (a pacifist game).
  if (!playerCanFight(g)) return;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind === "object" && e.obj?.type === "door" && e.obj.sealRoom === room.id && outsideDoor(g, e, room)) return;
  }
  seal(g, room, true);
}

/** Is the player in or on the outer side of this doorway of the room (near it)? */
export function outsideDoor(g: Game, door: Entity, room: Room): boolean {
  const p = g.player;
  const py = g.side ? p.y - p.h / 2 : p.y;
  const dy = g.side ? door.y - door.h / 2 : door.y;
  const cx = room.rect.x + room.rect.w / 2;
  const cy = room.rect.y + room.rect.h / 2;
  if (door.h >= door.w) {
    if (Math.abs(py - dy) > door.h / 2 + p.h / 2 + 1) return false;
    const inward = Math.sign(cx - door.x) || 1;
    return (p.x - door.x) * inward < door.w / 2 + p.w / 2 + 0.05 && Math.abs(p.x - door.x) < 3;
  }
  if (Math.abs(p.x - door.x) > door.w / 2 + p.w / 2 + 1) return false;
  const inward = Math.sign(cy - dy) || 1;
  return (py - dy) * inward < door.h / 2 + p.h / 2 + 0.05 && Math.abs(py - dy) < 3;
}

/** World convention: a door spawned with `room` set (and no gate) seals while that room has live enemies. */
function hasRoomDoor(g: Game, roomId: string): boolean {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "object" && e.obj?.type === "door" && e.obj.sealRoom === roomId) return true;
  return false;
}

function seal(g: Game, room: Room, on: boolean): void {
  // The guide says "clear the room" while it holds the player, and goes back to the route after (#135).
  g.d.guideDirty = true;
  if (on) g.d.sealed.push(room.id);
  else g.d.sealed = g.d.sealed.filter((r) => r !== room.id);
  const r = room.rect;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "object" || e.obj?.type !== "door") continue;
    if (e.obj.sealRoom) {
      if (e.obj.sealRoom === room.id) setDoorSealed(g, e, on);
      continue;
    }
    if (e.x >= r.x - 1.5 && e.x <= r.x + r.w + 1.5 && e.y >= r.y - 1.5 && e.y <= r.y + r.h + 1.5) setDoorSealed(g, e, on);
  }
  const s = g.d.state;
  if (!g.d.bossId) {
    s.music = on ? g.spec.look.music.combat : g.spec.look.music.explore;
    g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
  }
}

export function unsealAll(g: Game): void {
  for (const id of [...g.d.sealed]) {
    const r = findRoom(g, id);
    if (r) seal(g, r, false);
  }
  g.d.sealed = [];
}

export function updateRooms(g: Game): void {
  const s = g.d.state;
  const d = g.d;
  const p = g.player;
  const roomId = g.roomOf(p.x, g.side ? p.y - 0.1 : p.y);
  if (roomId !== s.roomId) {
    s.roomId = roomId;
    const r = findRoom(g, roomId);
    if (r) enterRoom(g, r);
  }
  const room = findRoom(g, roomId);
  if (room && p.alive && (g.d.state.tick & 3) === 0) trySeal(g, room);
  const locked = !!room && (room.lock || d.sealed.includes(room.id));
  const list = s.entities as Entity[];
  for (let i = 0; i < list.length; i++) {
    const e = list[i]!;
    if (e === p || e.gone) continue;
    if (e.kind === "projectile" || e.kind === "zone") {
      e.active = true;
      continue;
    }
    if (e.kind === "enemy" || e.kind === "boss") e.room = g.roomOf(e.x, g.side ? e.y - e.h / 2 : e.y);
    const near = Math.abs(e.x - p.x) < FEEL.activeRangeX && Math.abs(e.y - p.y) < FEEL.activeRangeY;
    if (e.kind === "boss" && d.bossId === e.id) e.active = true;
    else if (e.ai.boss) e.active = true;
    else if (e.kind === "object" && e.obj?.always) e.active = true;
    else e.active = locked ? e.room === roomId || (e.room === "" && near) : near || (e.room !== "" && e.room === roomId);
    if (!e.active && g.spec.open) e.active = openActive(g, e);
    if (!d.seenEnemy && (e.kind === "enemy" || e.kind === "boss") && e.active && Math.abs(e.x - p.x) < 9 && Math.abs(e.y - p.y) < 6) {
      d.seenEnemy = true;
      g.hint("attack");
      queueHint(g, "secondary");
      queueHint(g, "special");
    }
  }
  // Unseal cleared rooms.
  for (const id of d.sealed) {
    if (hostilesIn(g, id) === 0) {
      const r = findRoom(g, id);
      if (r) seal(g, r, false);
      // #221: a cleared room is a signal (a roguelite's choice after every room), but only for games played at
      // SIM_ROOM_CLEARED or later: a signal runs a quest pass in its tick, and a stored game must play as verified.
      // Once a game per room, so a room the player fled and came back to (or whose foes came back) is not a second choice.
      if (r && (g.spec.meta.sim ?? 1) >= SIM_ROOM_CLEARED && !g.spec.open && !(d.roomsCleared ?? []).includes(id)) {
        d.roomsCleared = [...(d.roomsCleared ?? []), id];
        g.signal("room_cleared", id, 0);
      }
      break;
    }
  }
  // #30: the foes keeping the player shut in, for the HUD's markers on the last few.
  if (room && d.sealed.includes(room.id) && !d.bossId) {
    const ids: number[] = [];
    hostilesIn(g, room.id, ids);
    s.sealFoes = ids;
  } else if (s.sealFoes) delete s.sealFoes;
  // Keep the player inside a sealed room or a boss arena.
  let clampRect = null as null | { x: number; y: number; w: number; h: number };
  const boss = d.bossId ? g.get(d.bossId) : undefined;
  if (boss && boss.alive && boss.boss && boss.boss.st !== "dormant") clampRect = boss.boss.arena;
  else if (room && d.sealed.includes(room.id)) clampRect = room.rect;
  if (clampRect && p.alive) {
    const hw = p.w / 2;
    if (p.x >= clampRect.x - 1 && p.x <= clampRect.x + clampRect.w + 1) {
      if (p.x < clampRect.x + hw) {
        p.x = clampRect.x + hw;
        if (p.vx < 0) p.vx = 0;
      } else if (p.x > clampRect.x + clampRect.w - hw) {
        p.x = clampRect.x + clampRect.w - hw;
        if (p.vx > 0) p.vx = 0;
      }
      if (!g.side) p.y = Math.max(clampRect.y + p.h / 2, Math.min(clampRect.y + clampRect.h - p.h / 2, p.y));
    }
  }
  if (d.bossDoneT > 0) {
    d.bossDoneT -= g.dt;
    if (d.bossDoneT <= 0) {
      d.bossId = 0;
      s.boss = null;
      s.music = g.spec.look.music.explore;
      g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
    }
  }
}

export function updateCamera(g: Game): void {
  const s = g.d.state;
  const p = g.player;
  const cam = s.camera;
  if (g.side) {
    cam.x = p.x + p.facing * 1.5;
    cam.y = p.y - p.h * 0.5 - 1;
  } else {
    cam.x = p.x;
    cam.y = p.y;
  }
  const boss = g.d.bossId ? g.get(g.d.bossId) : undefined;
  const room = findRoom(g, s.roomId);
  let b: { x: number; y: number; w: number; h: number };
  if (boss && boss.boss?.arena && boss.boss.st !== "dormant") b = boss.boss.arena;
  else if (room && (room.lock || g.d.sealed.includes(room.id))) b = room.rect;
  else b = { x: 0, y: 0, w: g.area.w, h: g.area.h };
  const cb = cam.bounds;
  if (!cb || cb.x !== b.x || cb.y !== b.y || cb.w !== b.w || cb.h !== b.h) cam.bounds = { x: b.x, y: b.y, w: b.w, h: b.h };
}

/** Does the player have any way to damage enemies (a damaging weapon equipped, stomp or ground pound)? */
export function playerCanFight(g: Game): boolean {
  const w = g.d.state.player.weapons;
  for (const id of [w.primary, w.secondary, w.special]) {
    const def = id ? g.spec.weapons.find((x) => x.id === id) : undefined;
    if (def && def.kind !== "none" && def.kind !== "heal_pulse") return true;
  }
  return g.side && (g.has("stomp") || g.has("ground_pound"));
}
