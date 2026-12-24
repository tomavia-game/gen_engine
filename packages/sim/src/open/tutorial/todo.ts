import type { TodoView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { knowledge } from "../../guide";
import { itemCount, itemOne, landmarkName, npcName } from "../../guide/names";
import { Ctx } from "../../guide/places";
import { Planner } from "../../guide/plan";
import { sentence } from "../../guide/words";
import { missions } from "../missions/data";
import { offerable } from "../missions/offers";
import { landmarkPoint } from "../missions/places";
import { trackedQuest } from "./data";

export const TODO_EVERY = 30;
export const TODO_MAX = 8;

export type TodoSource = (g: Game, here: { area: string; x: number; y: number }) => TodoView[];

export const TODO_SOURCES: TodoSource[] = [];

export function registerTodoSource(src: TodoSource): void {
  if (!TODO_SOURCES.includes(src)) TODO_SOURCES.push(src);
}

export function todoDist(here: { area: string; x: number; y: number }, area: string, x: number, y: number): number {
  return area === here.area ? Math.round(Math.hypot(x - here.x, y - here.y)) : 100000;
}

function npcPoint(g: Game, npc: string): { area: string; x: number; y: number } | null {
  const e = (g.d.state.entities as Entity[]).find((x) => x.kind === "npc" && x.ref === npc && !x.gone);
  if (e) return { area: g.area.id, x: e.x, y: e.y };
  for (const aid in g.world.areas) {
    const sp = g.world.areas[aid]!.spawns.find((s) => s.kind === "npc" && s.ref === npc);
    if (sp) return { area: aid, x: sp.x, y: sp.y };
  }
  return null;
}

const missionSource: TodoSource = (g, here) => {
  const out: TodoView[] = [];
  const k = knowledge(g);
  const active = missions(g).active;
  const p = new Planner(new Ctx(g, k), false);
  for (const qd of g.spec.quests) {
    const ms = qd.mission;
    if (!ms || qd.id === active || !offerable(g, qd)) continue;
    let pt: { area: string; x: number; y: number } | null = null;
    let text = "";
    if (ms.giver) {
      pt = npcPoint(g, ms.giver);
      text = p.talk(ms.giver)?.text ?? sentence(`Talk to ${npcName(k, ms.giver)}`);
    } else if (ms.at) {
      pt = landmarkPoint(g, ms.at);
      text = sentence(`Go to ${landmarkName(k, ms.at)}${pt ? ` ${p.c.where(pt.area, pt)}` : ""}`);
    }
    if (!pt) continue;
    if (active) text = `${text} ${sentence("After your current mission")}`;
    const v: TodoView = { id: `mission:${qd.id}`, kind: ms.kind, title: qd.title, text, area: pt.area, x: pt.x, y: pt.y, dist: todoDist(here, pt.area, pt.x, pt.y) };
    if (!active) {
      v.quest = qd.id;
      if (trackedQuest(g) === qd.id) v.tracked = true;
    }
    out.push(v);
  }
  return out;
};

const shopSource: TodoSource = (g, here) => {
  const cur = g.spec.progression.currency;
  if (!cur) return [];
  const inv = g.d.state.player.inventory;
  const money = inv[cur] ?? 0;
  const k = knowledge(g);
  const rank = (kind: string) => (kind === "weapon" || kind === "tool" ? 0 : kind === "consumable" || kind === "ammo" ? 1 : 2);
  const out: TodoView[] = [];
  for (const n of g.spec.npcs) {
    if (!n.shop.length) continue;
    let best: { item: string; price: number; r: number } | null = null;
    for (const s of n.shop) {
      if (s.item === cur || (inv[s.item] ?? 0) > 0 || s.price > money) continue;
      const it = g.spec.items.find((i) => i.id === s.item);
      if (!it || it.kind === "quest") continue;
      const r = rank(it.kind);
      if (!best || r < best.r) best = { item: s.item, price: s.price, r };
    }
    if (!best) continue;
    const pt = npcPoint(g, n.id);
    if (!pt) continue;
    const price = best.price > 0 ? ` for ${itemCount(k, cur, best.price)}` : "";
    out.push({
      id: `shop:${n.id}`, kind: "shop", title: `Buy ${itemOne(k, best.item).replace(/^(a|an|the) /, "")}`,
      text: sentence(`Buy ${itemOne(k, best.item)} from ${npcName(k, n.id)}${price}`), area: pt.area, x: pt.x, y: pt.y, dist: todoDist(here, pt.area, pt.x, pt.y),
    });
  }
  out.sort((a, b) => a.dist - b.dist);
  return out.slice(0, 2);
};

let registered = false;

export function registerCoreTodo(): void {
  if (registered) return;
  registered = true;
  registerTodoSource(missionSource);
  registerTodoSource(shopSource);
}

export function buildTodo(g: Game): TodoView[] {
  const p = g.player;
  const here = { area: g.area.id, x: p.x, y: p.y };
  const all: TodoView[] = [];
  for (const src of TODO_SOURCES) {
    try {
      for (const v of src(g, here)) all.push(v);
    } catch (err) {
      g.warnOnce(`todo:${all.length}`, `a free-roam list source failed: ${(err as Error).message}`);
    }
  }
  const order: Record<string, number> = { finale: 0, story: 1 };
  all.sort((a, b) => a.dist - b.dist || (order[a.kind] ?? 2) - (order[b.kind] ?? 2) || (a.id < b.id ? -1 : 1));
  return all.slice(0, TODO_MAX);
}
