import { Flag, LIFE, districtAt, type GameSpec } from "@gen/spec";
import { setFlag, type Entity } from "../../../entity";
import type { Game } from "../../../game";
import { spawnEnemy } from "../../../spawn";
import { hostileSpawnOk, inSafeZone, onScreen, pin, reach, ringPoint, scaleToDistrict, spawnOk, unpin, walkable } from "../../core";
import { currency, rewardMoney } from "../../crime/economy";
import { lawFaction } from "../../crime/factions";
import { spawnPed } from "../../vehicles/peds";
import type { EventRec } from "../data";

export const PIN = "life";

export interface EventImpl {
  unfit(spec: GameSpec): string;
  start(g: Game, ev: EventRec): boolean;
  tick(g: Game, ev: EventRec): "run" | "done" | "missed";
  text(g: Game, ev: EventRec): string;
  label: string;
  hostile: boolean;
  acts?(g: Game, ev: EventRec, e: Entity): { id: string; label: string }[];
  act?(g: Game, ev: EventRec, e: Entity, id: string): void;
  doneText(g: Game, ev: EventRec): string;
  missedText(g: Game, ev: EventRec): string;
  end?(g: Game, ev: EventRec, how: "done" | "missed"): void;
  timeout?(g: Game, ev: EventRec): "done" | "missed";
}

export function eventPoint(g: Game, hostile: boolean): { x: number; y: number } | null {
  const min = reach(g, LIFE.eventMin);
  for (let i = 0; i < 14; i++) {
    const pt = ringPoint(g, min, min + 18);
    if (!walkable(g, pt.x, pt.y) || !spawnOk(g, pt.x, pt.y) || inSafeZone(g, pt.x, pt.y)) continue;
    if (hostile && !hostileSpawnOk(g, pt.x, pt.y)) continue;
    return { x: Math.floor(pt.x) + 0.5, y: Math.floor(pt.y) + 0.5 };
  }
  return null;
}

export function pointNear(g: Game, x: number, y: number, r: number, ok: (x: number, y: number) => boolean): { x: number; y: number } | null {
  for (let i = 0; i < 10; i++) {
    const a = g.rand() * Math.PI * 2;
    const d = 1 + g.rand() * r;
    const px = Math.floor(x + Math.cos(a) * d) + 0.5;
    const py = Math.floor(y + Math.sin(a) * d) + 0.5;
    if (walkable(g, px, py) && ok(px, py)) return { x: px, y: py };
  }
  return null;
}

function pedPool(g: Game, x: number, y: number): string[] {
  const region = g.area.open ? districtAt(g.area, x, y) : "";
  const all = g.spec.peds ?? [];
  const here = all.filter((p) => !p.regions.length || p.regions.includes(region));
  return (here.length ? here : all).map((p) => p.id);
}

export function eventPed(g: Game, ev: EventRec, x: number, y: number): Entity | null {
  const pool = pedPool(g, x, y);
  if (!pool.length) return null;
  const ref = pool[Math.floor(g.rand() * pool.length) % pool.length]!;
  const e = spawnPed(g, ref, x, y);
  if (!e) return null;
  e.x = x;
  e.y = y;
  e.ai.lf = "hold";
  e.ai.lfT = 0;
  e.ai.lfEvt = ev.kind;
  e.ai.nv = "flee";
  pin(e, PIN);
  ev.ids.push(e.id);
  return e;
}

export function hostilePool(g: Game, x: number, y: number): string[] {
  const law = lawFaction(g)?.id ?? "";
  const crew = new Set((g.spec.factions ?? []).filter((f) => f.kind === "crew" || f.id === law).flatMap((f) => f.members));
  const ok = (id: string) => {
    const def = g.spec.enemies.find((e) => e.id === id);
    return !!def && !crew.has(id) && def.faction !== law && !def.flying;
  };
  const region = g.spec.regions.find((r) => r.id === (g.area.open ? districtAt(g.area, x, y) : ""));
  const mix = (region?.enemies ?? []).filter((m) => (m.when ?? "any") !== "night").map((m) => m.enemy).filter(ok);
  if (mix.length) return [...new Set(mix)];
  const fac = (g.spec.factions ?? []).filter((f) => f.kind === "gang" || f.kind === "raiders").flatMap((f) => f.members).filter(ok);
  if (fac.length) return [...new Set(fac)];
  return g.spec.enemies.filter((e) => ok(e.id)).map((e) => e.id);
}

export function specHasHostiles(spec: GameSpec): boolean {
  const law = spec.open?.wanted.faction ?? "";
  const crew = new Set((spec.factions ?? []).filter((f) => f.kind === "crew" || f.id === law).flatMap((f) => f.members));
  return spec.enemies.some((e) => !crew.has(e.id) && e.faction !== law && !e.flying);
}

export function eventHostile(g: Game, ev: EventRec, ref: string, x: number, y: number): Entity | null {
  if (!hostileSpawnOk(g, x, y) || !walkable(g, x, y)) return null;
  const e = spawnEnemy(g, ref, x, y, true);
  if (!e) return null;
  scaleToDistrict(g, e);
  e.ai.owFac = "";
  e.ai.lfEvt = ev.kind;
  pin(e, PIN);
  ev.ids.push(e.id);
  return e;
}

export function weakest(g: Game, pool: string[]): string {
  let best = pool[0]!;
  let bt = Infinity;
  for (const id of pool) {
    const t = g.spec.enemies.find((e) => e.id === id)?.toughness ?? 3;
    if (t < bt) (bt = t), (best = id);
  }
  return best;
}

export const pick = <T>(g: Game, list: readonly T[]): T => list[Math.floor(g.rand() * list.length) % list.length]!;

export function part(g: Game, id: number | undefined): Entity | undefined {
  if (!id) return undefined;
  const e = g.get(id);
  return e && e.alive ? e : undefined;
}

export function reward(g: Game): number {
  return currency(g) ? rewardMoney(g, LIFE.eventReward) : 0;
}

export function disband(g: Game, ev: EventRec, leftovers: number[]): void {
  for (const id of ev.ids) {
    const e = g.get(id);
    if (!e) continue;
    if (e.kind === "ped") {
      unpin(e);
      if (e.ai.lf === "hold" || e.ai.lf === "follow") {
        setFlag(e, Flag.Hidden, false);
        e.ai.lf = "";
        e.ai.riding = 0;
      }
      delete e.ai.lfEvt;
    } else leftovers.push(id);
  }
  ev.ids.length = 0;
}

export function sweepLeftovers(g: Game, leftovers: number[]): void {
  for (let i = leftovers.length - 1; i >= 0; i--) {
    const e = g.get(leftovers[i]!);
    if (!e) {
      leftovers.splice(i, 1);
      continue;
    }
    if (!onScreen(g, e.x, e.y)) {
      g.remove(e);
      leftovers.splice(i, 1);
    }
  }
}
