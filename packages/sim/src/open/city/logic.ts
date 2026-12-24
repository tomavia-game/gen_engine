import type { Action, Cond } from "@gen/spec";
import type { Game } from "../../game";
import type { TriggerImpl } from "../../logic";
import type { ObjectiveImpl } from "../../logic/quests";
import type { ItemKindImpl } from "../../logic/items";
import { poiKind, type PoiKindImpl } from "../core";
import { ARMOR_ITEM } from "./armor";
import { city, propertyDef } from "./data";
import { grantProperty, owns } from "./property";

function jobCount(g: Game, ref: string): number {
  if (!g.spec.open) return 0;
  const t = city(g).total;
  if (ref) return t[ref] ?? 0;
  let n = 0;
  for (const k in t) n += t[k]!;
  return n;
}

export const CITY_OBJECTIVES: Record<string, ObjectiveImpl> = {
  job: {
    base: (g, o) => jobCount(g, o.ref),
    progress: (g, o, q) => jobCount(g, o.ref) - q.base,
  },
  buy: {
    progress: (g, o) => (g.spec.open && owns(g, o.ref) ? 1 : 0),
    goal: () => 1,
  },
};

export const CITY_TRIGGERS: Record<string, TriggerImpl> = {
  job_done: {},
  property_bought: {},
};

export const CITY_CONDS: Record<string, (g: Game, c: Cond) => boolean> = {
  owns: (g, c) => {
    const v = !!g.spec.open && (g.spec.properties?.length ?? 0) > 0 && owns(g, c.ref);
    return c.op === "not" ? !v : v;
  },
};

export const CITY_ACTIONS: Record<string, (g: Game, a: Action) => void> = {
  give_property: (g, a) => {
    if (!g.spec.open) return;
    const p = propertyDef(g, a.ref);
    if (p) grantProperty(g, p, 0);
  },
};

export const CITY_ITEM_KINDS: Record<string, ItemKindImpl> = { armor: ARMOR_ITEM };

export function cityPoiKinds(): Record<string, PoiKindImpl> {
  return {
    property: { ...poiKind("landmark"), services: ["for sale", "safehouse once bought"] },
    job: { ...poiKind("landmark"), services: ["side job"] },
  };
}
