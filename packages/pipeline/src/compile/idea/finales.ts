import { FINALE_FLAG, SHAPE_FLAG, routeFinales, type Cond, type FinaleRoute, type GameSpec } from "@gen/spec";
import type { IdeaParts } from "../../idea/parts";
import { arr, slug, str } from "../../util/text";
import type { Ctx } from "../logic";
import { condition } from "./endings";
import { decidersOf, decides, nearFlags, type Deciders } from "./moves";
import type { Fix, IdeaWorld } from "./types";

type Rec = Record<string, unknown>;
type Finale = NonNullable<IdeaParts["finales"]>[number];

const MOST = 3;
const LAST_STEPS = 2;
const ROUTE = /^finale_route_\d+$/;
const ROUTED = "finale_routed";
const gameOver = (c: Cond): boolean => c.test === "flag" && c.ref === SHAPE_FLAG.holdLost;

export const finaleId = (title: string, i: number): string => `last_${slug(title, `task_${i + 1}`)}`.slice(0, 48);
const written = (parts: IdeaParts | undefined): Finale[] => arr(parts?.finales as unknown).filter((f): f is Finale => !!f && typeof f === "object" && !!str((f as Finale).title) && arr((f as Finale).steps).length > 0).slice(0, MOST);

export function finaleQuests(parts: IdeaParts | undefined): Rec[] {
  const all = written(parts);
  return all.length < 2 ? [] : all.map((f, i) => ({
    id: finaleId(f.title, i), title: f.title, desc: "", main: false, auto: false, rewards: [], next: "",
    stages: f.steps.slice(0, LAST_STEPS).map((s) => ({ text: s.text, objective: { type: s.do, ref: s.ref, to: s.to, n: 1 }, then: [] })),
  }));
}

export function finalesFor(parts: IdeaParts, w: IdeaWorld, d: Deciders, ctx: Ctx, fix: Fix): void {
  const all = written(parts).map((f, i) => ({ f, quest: ctx.t.quest.resolve(finaleId(f.title, i)) }));
  if (all.length < 2) return;
  const live = all.filter((x) => w.quests.some((q) => q.id === x.quest));
  const plain = live.find((x) => x.f.when === "otherwise") ?? live[live.length - 1];
  const seen = new Set<string>();
  const routes: FinaleRoute[] = live.flatMap((x) => {
    const cond = x === plain ? null : condition(x.f, w, d, ctx);
    const key = JSON.stringify(cond);
    if (!cond || gameOver(cond) || seen.has(key)) return [];
    seen.add(key);
    return [{ if: [cond], quest: x.quest }];
  });
  const lost = all.filter((x) => x !== plain && !routes.some((r) => r.quest === x.quest)).map((x) => x.quest);
  if (routes.length) routes.push({ if: [], quest: plain!.quest });
  const gone = new Set(routes.length ? lost : all.map((x) => x.quest));
  if (gone.size) fix(`last tasks ${[...gone].join(", ")}: nothing in the game decides between them; left out`);
  w.quests.splice(0, w.quests.length, ...w.quests.filter((q) => !gone.has(q.id)));
  if (routes.length) takeRoutes(w, routes);
}

function takeRoutes(w: Pick<GameSpec, "quests" | "rules" | "win">, routes: readonly FinaleRoute[]): void {
  const made = routeFinales(w as GameSpec, routes);
  w.quests.splice(0, w.quests.length, ...made.quests);
  w.rules.splice(0, w.rules.length, ...made.rules);
  w.win = made.win;
}

export const routesOf = (spec: Pick<GameSpec, "rules">): FinaleRoute[] =>
  spec.rules.filter((r) => ROUTE.test(r.id)).map((r) => ({ if: r.if.filter((c) => c.ref !== ROUTED), quest: r.do.find((a) => a.do === "start_quest")?.ref ?? "" }));

export const finaleFlags = (spec: Pick<GameSpec, "rules">): string[] => (routesOf(spec).length ? [FINALE_FLAG, ROUTED] : []);

export function keepRoutes(spec: GameSpec, settled: boolean): string {
  const routes = routesOf(spec);
  if (!routes.length) return "";
  const d = decidersOf(spec, settled);
  for (const r of routes) nearFlags(r.if, d);
  const kept = routes.filter((r, i) => spec.quests.some((q) => q.id === r.quest) && (i === routes.length - 1 || (r.if.length > 0 && r.if.every((c) => !gameOver(c) && decides(c, spec, d)))));
  const whole = kept.length === routes.length && spec.quests.some((q) => q.main && !routes.some((r) => r.quest === q.id));
  if (whole) {
    takeRoutes(spec, kept);
    return "";
  }
  if (kept.length < 2) return oneFinale(spec);
  kept[kept.length - 1]!.if = [];
  const gone = new Set(routes.filter((r) => !kept.includes(r)).map((r) => r.quest));
  spec.quests = spec.quests.filter((q) => !gone.has(q.id));
  takeRoutes(spec, kept);
  return "last tasks: one lost what decides it";
}

export function oneFinale(spec: GameSpec): string {
  const routes = routesOf(spec);
  if (!routes.length) return "";
  const last = new Set(routes.map((r) => r.quest));
  const main = spec.quests.find((q) => q.main && !last.has(q.id));
  if (!main) return "";
  spec.quests = spec.quests.filter((q) => !last.has(q.id));
  spec.rules = spec.rules.filter((r) => !ROUTE.test(r.id));
  spec.win = { ...spec.win, kind: "quest", ref: main.id };
  return "last tasks: the way the game was played no longer decides the last task";
}
