import { NEEDS, type TodoView } from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { definite } from "../../guide/words";
import { todoDist, type TodoSource } from "../tutorial/todo";
import { hasWild, wd, wildSpec } from "./data";
import { needText } from "./needs";
import { feedsNeeded, tamable } from "./tame";

export const TAME_TODO_RANGE = 40;

export const wildTodo: TodoSource = (g: Game, here) => {
  if (!hasWild(g)) return [];
  const out: TodoView[] = [];
  const inv = g.d.state.player.inventory;
  const name = (id: string) => g.spec.items.find((i) => i.id === id)?.name ?? id;
  const best = new Map<string, { e: Entity; d: number }>();
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "creature" || !e.alive || e.gone || e.ai.tame) continue;
    const c = g.spec.creatures?.find((x) => x.id === e.ref);
    if (!tamable(c, e) || !(inv[c.food] ?? 0)) continue;
    const d = Math.hypot(e.x - here.x, e.y - here.y);
    if (d > TAME_TODO_RANGE) continue;
    const b = best.get(c.id);
    if (!b || d < b.d) best.set(c.id, { e, d });
  }
  for (const { e } of [...best.values()].sort((a, b) => a.d - b.d).slice(0, 2)) {
    const c = g.spec.creatures!.find((x) => x.id === e.ref)!;
    const n = Math.max(1, feedsNeeded(c) - (e.ai.fed ?? 0));
    out.push({
      id: `tame:${c.id}`, kind: "tame", title: `Tame ${definite(c.name)}`,
      text: `Feed ${definite(c.name)} ${name(c.food)}${n > 1 ? ` ${n} times` : ""}: walk up and press {interact}.`,
      area: here.area, x: e.x, y: e.y, dist: todoDist(here, here.area, e.x, e.y),
    });
  }
  const w = wildSpec(g.spec);
  const d = wd(g);
  if (w.hunger && d.hunger < NEEDS.low) {
    out.push({
      id: "need:hunger", kind: "need", title: "Eat something",
      text: needText(g, "hunger", d.hunger <= 0 ? "empty" : "low"),
      area: here.area, x: here.x, y: here.y, dist: 0,
    });
  }
  if (w.warmth && d.warmth < NEEDS.low) {
    out.push({
      id: "need:warmth", kind: "need", title: "Warm up",
      text: needText(g, "warmth", d.warmth <= 0 ? "empty" : "low"),
      area: here.area, x: here.x, y: here.y, dist: 0,
    });
  }
  return out;
};
