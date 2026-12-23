import type { Action, GameSpec, Objective } from "@gen/spec";
import { memory } from "../../area";
import type { Entity } from "../../entity";
import type { Game } from "../../game";

export interface Point {
  area: string;
  x: number;
  y: number;
}

export function landmarkPoint(g: Game, id: string): Point | null {
  if (!id) return null;
  for (const aid in g.world.areas) {
    const a = g.world.areas[aid]!;
    const poi = a.open?.pois.find((p) => p.id === id);
    if (poi) return { area: aid, x: poi.door?.x ?? poi.x, y: poi.door?.y ?? poi.y };
  }
  for (const aid in g.world.areas) {
    const an = g.world.areas[aid]!.anchors[id];
    if (an) return { area: aid, x: an.x, y: an.y };
  }
  return null;
}

export function tagged(g: Game, quest: string): Entity[] {
  const out: Entity[] = [];
  for (const e of g.d.state.entities as Entity[]) if (!e.gone && e.ai.owMission === quest) out.push(e);
  return out;
}

export function isTagged(e: Entity, quest: string): boolean {
  return e.ai.owMission === quest;
}

export function beginOf(begin: readonly Action[] | undefined, ref: string): Action | undefined {
  return begin?.find((a) => a.ref === ref && (a.do === "spawn_vehicle" || a.do === "give_vehicle" || a.do === "spawn_enemy" || a.do === "spawn_item"));
}

export function destroyObjects(spec: GameSpec, ref: string): string[] {
  return spec.objects.filter((o) => o.id === ref || o.id.startsWith(`${ref}_`) || o.type === ref).map((o) => o.id);
}

export function destroyVehicles(spec: GameSpec, ref: string): string[] {
  return (spec.vehicles ?? []).filter((v) => v.id === ref || v.id.startsWith(`${ref}_`)).map((v) => v.id);
}

export function objectsBroken(g: Game, ref: string): number {
  const ids = new Set(destroyObjects(g.spec, ref));
  if (!ids.size) return 0;
  let n = 0;
  for (const aid in g.world.areas) {
    const a = g.world.areas[aid]!;
    const mem = g.d.areas[aid] ? memory(g, aid) : undefined;
    for (const sp of a.spawns) {
      if (sp.kind !== "object" || !ids.has(sp.ref)) continue;
      if (mem && (mem.gone.includes(sp.uid) || mem.objs[sp.uid]?.broken)) n++;
    }
  }
  return n;
}

export function thingName(spec: GameSpec, ref: string): string {
  return spec.vehicles?.find((v) => v.id === ref)?.name || spec.enemies.find((e) => e.id === ref)?.name || spec.npcs.find((n) => n.id === ref)?.name || ref.replace(/_/g, " ");
}

export function isVehicleId(spec: GameSpec, ref: string): boolean {
  return !!spec.vehicles?.some((v) => v.id === ref);
}

export function destination(g: Game, o: Objective): Point | null {
  return landmarkPoint(g, o.to) ?? (o.type === "reach" ? landmarkPoint(g, o.ref) : null);
}
