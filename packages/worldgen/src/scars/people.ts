import { SCARS, Tile, plotPeople, type Area, type GameSpec } from "@gen/spec";
import { isFlying } from "../content";
import { at, free, type Sketch } from "./sketch";

export const needed = (spec: GameSpec): Set<string> => {
  const out = new Set<string>(plotPeople(spec));
  for (const q of spec.quests) {
    if (q.mission?.giver) out.add(q.mission.giver);
    for (const s of q.stages) for (const r of [s.objective.ref, s.objective.to]) out.add(r);
  }
  return out;
};

export function sendAway(s: Sketch): void {
  const wanted = needed(s.spec);
  for (const sp of s.area.spawns) if (sp.kind === "npc" && !wanted.has(sp.ref)) s.hide.add(sp.uid);
}

export function reward(spec: GameSpec, used: ReadonlySet<string>): string {
  const cur = spec.progression.currency || spec.items.find((i) => i.kind === "currency")?.id;
  const loose = (kind: string) => spec.items.find((i) => i.kind === kind && !used.has(i.id))?.id;
  return cur ?? loose("consumable") ?? loose("heal") ?? "";
}

export function holders(s: Sketch, area: Area): void {
  const roster = s.spec.regions.find((r) => r.id === area.regionId)!.enemies.map((e) => s.spec.enemies.find((x) => x.id === e.enemy)).filter((e) => e && !isFlying(e) && !e.minion);
  if (!roster.length) return;
  const away = Object.entries(area.anchors).filter(([k]) => k === "start" || k.startsWith("from:") || k.startsWith("to:")).map(([, p]) => p);
  const people = area.spawns.filter((x) => x.kind === "npc" || x.objectType === "checkpoint" || x.objectType === "campfire" || x.objectType === "door");
  let n = 0;
  for (let t = 0; t < 400 && n < SCARS.holders; t++) {
    const x = s.rng.int(2, area.w - 3), y = s.rng.int(2, area.h - 3);
    if (at(s, x, y) !== Tile.Empty || !free(s, x, y) || !s.stands(x, y)) continue;
    const p = { x: x + 0.5, y: area.view === "side" ? y + 1 : y + 0.5 };
    const far = (list: { x: number; y: number }[], r: number) => list.every((q) => Math.hypot(q.x - p.x, q.y - p.y) >= r);
    if (!far(away, SCARS.holderGap) || !far(people, SCARS.keepClear * 2) || !far(s.spawns, SCARS.keepClear * 2)) continue;
    const room = area.rooms.find((r) => p.x >= r.rect.x && p.x < r.rect.x + r.rect.w && p.y - 0.01 >= r.rect.y && p.y - 0.01 < r.rect.y + r.rect.h);
    s.spawns.push({ uid: `s:${s.id}:${s.spawns.length}`, kind: "enemy", ref: s.rng.pick(roster)!.id, ...p, ...(room ? { room: room.id } : {}) });
    n++;
  }
}
