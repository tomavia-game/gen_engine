import { districtAt, type Area, type Objective } from "@gen/spec";
import type { Game } from "../../game";
import type { QuestData } from "../../data";
import { memory } from "../../area";
import { enteredRegion } from "../../modes";
import { COND_IMPLS } from "../../logic";
import { OBJECTIVE_IMPLS, clearSpares, type ObjectiveImpl } from "../../logic/quests";
import { cache, core } from "./data";
import { syncGone } from "./stream";

export function currentRegion(g: Game): string {
  const a = g.area;
  if (!a) return "";
  return a.open ? districtAt(a, g.player.x, g.player.y) : a.regionId;
}

export function tickDistrict(g: Game): void {
  if (!g.area.open) return;
  const c = core(g);
  const now = districtAt(g.area, g.player.x, g.player.y);
  if (now === c.district) return;
  c.district = now;
  enteredRegion(g, now);
}

export function settleDistrict(g: Game): void {
  core(g).district = g.area.open ? districtAt(g.area, g.player.x, g.player.y) : "";
}

const districtSpawns = new WeakMap<Area, Map<string, string[]>>();

function hostileUids(a: Area, region: string): string[] {
  let m = districtSpawns.get(a);
  if (!m) {
    m = new Map();
    for (const sp of a.spawns) {
      if (sp.kind !== "enemy" && sp.kind !== "boss") continue;
      const r = districtAt(a, sp.x, sp.y);
      let list = m.get(r);
      if (!list) m.set(r, (list = []));
      list.push(sp.uid);
    }
    districtSpawns.set(a, m);
  }
  return m.get(region) ?? [];
}

function openAreaOf(g: Game, region: string): Area | undefined {
  for (const id in g.world.areas) {
    const a = g.world.areas[id]!;
    if (a.open?.districts.some((d) => d.regionId === region)) return a;
  }
  return undefined;
}

export function districtCleared(g: Game, region: string, spare: readonly string[] = []): boolean | undefined {
  const a = openAreaOf(g, region);
  if (!a) return undefined;
  if (!g.d.regionsSeen.includes(region)) return false;
  let uids = hostileUids(a, region);
  if (spare.length) {
    const skip = new Set(a.spawns.filter((sp) => sp.kind === "boss" && spare.includes(sp.ref)).map((sp) => sp.uid));
    if (skip.size) uids = uids.filter((u) => !skip.has(u));
  }
  if (!uids.length) return true;
  let set: Set<string>;
  if (a.id === g.area.id) {
    const c = cache(g);
    syncGone(g, c);
    set = c.gone;
  } else set = new Set(memory(g, a.id).gone);
  return uids.every((u) => set.has(u));
}

export function registerDistrictLogic(): void {
  const reach = OBJECTIVE_IMPLS.reach!;
  if (!(reach as { owDistrict?: boolean }).owDistrict) {
    const wrapped: ObjectiveImpl & { owDistrict: boolean } = {
      ...reach,
      owDistrict: true,
      progress: (g: Game, o: Objective, q: QuestData) => {
        if (!g.spec.open || !g.area.open) return reach.progress(g, o, q);
        return currentRegion(g) === o.ref || g.d.landmarksSeen.includes(o.ref) ? 1 : 0;
      },
    };
    OBJECTIVE_IMPLS.reach = wrapped;
  }
  const clear = OBJECTIVE_IMPLS.clear!;
  if (!(clear as { owDistrict?: boolean }).owDistrict) {
    const wrapped: ObjectiveImpl & { owDistrict: boolean } = {
      ...clear,
      owDistrict: true,
      progress: (g: Game, o: Objective, q: QuestData) => {
        const r = g.spec.open ? districtCleared(g, o.ref, clearSpares(g, q)) : undefined;
        return r === undefined ? clear.progress(g, o, q) : r ? 1 : 0;
      },
    };
    OBJECTIVE_IMPLS.clear = wrapped;
  }
  const inRegion = COND_IMPLS.in_region!;
  if (!(inRegion as { owDistrict?: boolean }).owDistrict) {
    const wrapped = Object.assign(
      (g: Game, c: Parameters<typeof inRegion>[1]) => {
        if (!g.spec.open || !g.area.open) return inRegion(g, c);
        const here = currentRegion(g) === c.ref;
        return c.op === "not" ? !here : here;
      },
      { owDistrict: true },
    );
    COND_IMPLS.in_region = wrapped;
  }
}
