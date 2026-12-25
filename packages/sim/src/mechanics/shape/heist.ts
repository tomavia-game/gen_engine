import {
  HEIST, SHAPE_FLAG, SHAPE_REACH, heistKnowFlag, heistOf, heistOpenFlag, heistWayFlag,
  type Action, type Exit, type HeistShape, type UiCommand, type Vec2,
} from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { atLandmark, findSpot, runActions, setFlagValue } from "../../logic";
import { joinWave } from "../../logic/waves";
import { memory } from "../../area";
import { currentRegion } from "../../open/core/district";
import { spawnEnemy } from "../../spawn";
import { FLAG_GUIDES } from "../../guide/registry";
import type { Plan, Planner } from "../../guide/plan";
import { definite } from "../../guide/words";
import { mechData, registerMechanic } from "../systems";
import { addTally } from "./tally";
import { askedFor, cheapest, chosen, closeSay, near, npcCalled, openSay, say } from "./talk";

type Approach = HeistShape["approaches"][number];
type Intel = HeistShape["intel"][number];

const ASK = "approach";
const INTEL_TALK = "intel";

interface HeistData {
  asked: string;
  waiting: string;
  met: string[];
  seen: string[];
  away: boolean;
}

const data = (g: Game): HeistData => mechData(g, "heist", () => ({ asked: "", waiting: "", met: [], seen: [], away: false }));
const shapeOf = (g: Game) => heistOf(g.spec)!;
const flag = (g: Game, f: string) => !!g.d.state.flags[f];
const wayOf = (g: Game, h: HeistShape) => h.approaches.find((a) => flag(g, heistWayFlag(a.id)));
const knows = (g: Game, i: Intel) => flag(g, heistKnowFlag(i.id));
const hasKit = (g: Game, a: Approach) => !a.item || (g.d.state.player.inventory[a.item] ?? 0) > 0;
const itemCalled = (g: Game, id: string) => g.spec.items.find((i) => i.id === id)?.name ?? id;
const placeOf = (g: Game, id: string) => definite(g.spec.regions.find((r) => r.id === id)?.name ?? id);
const exitAt = (e: Exit): Vec2 => ({ x: e.rect.x + e.rect.w / 2, y: e.rect.y + e.rect.h / 2 });
const act = (g: Game, list: HeistShape["trouble"]["do"]) => runActions(g, list as Action[]);

function spareWay(g: Game, h: HeistShape, used: Approach): Approach | undefined {
  const place = g.world.areas[h.place]!;
  const exitOf = (a: Approach) => place.exits.find((e) => e.gate?.ref === heistOpenFlag(a.id));
  const from = exitOf(used);
  const far = (a: Approach) => {
    const e = exitOf(a);
    return e && from ? Math.hypot(exitAt(e).x - exitAt(from).x, exitAt(e).y - exitAt(from).y) : -1;
  };
  return h.approaches.filter((a) => a !== used && exitOf(a) && place.anchors[`out:${a.id}`]).sort((a, b) => far(b) - far(a))[0];
}

export function chooseWay(g: Game, id: string): boolean {
  const h = shapeOf(g);
  const a = h.approaches.find((x) => x.id === id);
  if (!a || !askedFor(g, SHAPE_FLAG.heistWay) || wayOf(g, h) || !hasKit(g, a) || g.area.regionId === h.place) return false;
  closeSay(g, ASK);
  setFlagValue(g, heistOpenFlag(id), true);
  setFlagValue(g, heistWayFlag(id), true);
  setFlagValue(g, SHAPE_FLAG.heistWay, true);
  g.emit({ t: "shape", what: "approach", id, text: `${a.name}: this is the way in now. Every other way is shut.` });
  act(g, a.do);
  return true;
}

function askWay(g: Game, h: HeistShape, a: Approach): void {
  const left = h.intel.filter((i) => !knows(g, i)).length;
  const unknown = left ? ` There ${left === 1 ? "is 1 thing" : `are ${left} things`} about this job you do not know yet.` : "";
  openSay(g, {
    id: ASK, who: "sign", name: a.name,
    text: `${a.desc}${unknown} You can choose only one way in.`,
    choices: [
      { text: hasKit(g, a) ? "Go in this way." : `You need ${definite(itemCalled(g, a.item))} for this.`, enabled: hasKit(g, a) },
      { text: "Not yet.", enabled: true },
    ],
  });
}

function command(g: Game, cmd: UiCommand): boolean {
  if (cmd.type === "approach") return chooseWay(g, cmd.id);
  const i = chosen(g, cmd, ASK);
  if (i < 0) return false;
  if (i !== 0 || !chooseWay(g, data(g).asked)) closeSay(g, ASK);
  return true;
}

function lookAtWays(g: Game, h: HeistShape): void {
  const d = data(g);
  if (wayOf(g, h) || !askedFor(g, SHAPE_FLAG.heistWay)) return;
  let at: Approach | undefined;
  let gap = Infinity;
  for (const e of g.area.exits) {
    const a = h.approaches.find((x) => heistOpenFlag(x.id) === e.gate?.ref);
    if (!a) continue;
    const py = g.side ? g.player.y - g.player.h / 2 : g.player.y;
    const dx = Math.max(e.rect.x - g.player.x, 0, g.player.x - e.rect.x - e.rect.w);
    const dy = Math.max(e.rect.y - py, 0, py - e.rect.y - e.rect.h);
    const r = Math.hypot(dx, dy);
    if (r < gap) (gap = r), (at = a);
  }
  if (!at || gap > HEIST.askAgain) d.asked = "";
  else if (gap <= HEIST.askNear && d.asked !== at.id) {
    d.asked = at.id;
    g.d.exitGuard = true;
    askWay(g, h, at);
  }
}

function learn(g: Game, i: Intel): void {
  if (knows(g, i)) return;
  const h = shapeOf(g);
  openSay(g, { id: INTEL_TALK, who: i.from && g.spec.npcs.some((n) => n.id === i.from) ? i.from : "sign", name: g.spec.npcs.some((n) => n.id === i.from) ? npcCalled(g, i.from) : i.name, text: i.desc });
  setFlagValue(g, heistKnowFlag(i.id), true);
  const guards = !flag(g, SHAPE_FLAG.heistTrouble) && g.world.areas[h.place]?.spawns.some((s) => s.kind === "enemy") ? ` Fewer guards will stand near your way into ${placeOf(g, h.place)}.` : "";
  g.emit({ t: "shape", what: "intel", id: i.id, text: `You learned about ${definite(i.name)}.${guards}` });
  act(g, i.do);
}

function met(g: Game, ref: string): void {
  const h = shapeOf(g);
  const i = h.intel.find((x) => x.from === ref && !knows(g, x));
  if (!i) return;
  const d = data(g);
  const npc = g.spec.npcs.find((n) => n.id === ref);
  if (npc?.dialogue && !d.met.includes(ref)) {
    d.met.push(ref);
    d.waiting = i.id;
    return;
  }
  learn(g, i);
}

function thinGuards(g: Game): void {
  const h = shapeOf(g);
  const d = data(g);
  const way = wayOf(g, h);
  if (g.area.id !== h.place || !way || d.away) return;
  d.away = true;
  const known = h.intel.filter((i) => knows(g, i)).length;
  const share = Math.min(HEIST.guardsAwayMost, known * HEIST.guardsAwayPerIntel);
  const at = g.area.anchors[`way:${way.id}`] ?? g.player;
  const guards = (g.d.state.entities as Entity[]).filter((e) => e.kind === "enemy" && !e.gone && e.uid);
  guards.sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y) || a.id - b.id);
  const gone = known ? Math.max(1, Math.round(guards.length * share)) : 0;
  const mem = memory(g, g.area.id);
  for (const e of guards.slice(0, gone)) {
    e.alive = false;
    e.gone = true;
    mem.gone.push(e.uid!);
  }
  if (gone && guards.length) g.emit({ t: "toast", text: `What you learned helps: ${gone} fewer ${gone === 1 ? "guard stands" : "guards stand"} near this way in.` });
}

function countNotice(g: Game): void {
  const d = data(g);
  if ((g.d.state.tick & 7) !== 0) return;
  for (const e of g.d.state.entities as Entity[]) {
    if (e.kind !== "enemy" || !e.alive || e.gone || e.sight || !e.uid || d.seen.includes(e.uid)) continue;
    if (!e.ai.see || !(e.ai.pdist < e.ai.aggro)) continue;
    d.seen.push(e.uid);
    addTally(g, "alarms");
  }
}

function raiseAlarm(g: Game, h: HeistShape): void {
  const used = wayOf(g, h) ?? h.approaches[0]!;
  const spare = spareWay(g, h, used);
  setFlagValue(g, SHAPE_FLAG.heistTrouble, true);
  if (spare) {
    setFlagValue(g, heistOpenFlag(used.id), false);
    setFlagValue(g, heistOpenFlag(spare.id), true);
    for (const id of [h.place, ...g.world.areas[h.place]!.exits.map((e) => e.toArea)]) {
      const objs = memory(g, id).objs;
      for (const e of g.world.areas[id]?.exits ?? []) if (e.gate?.ref === heistOpenFlag(used.id)) delete objs[`exit:${e.id}`];
    }
  }
  const open = spare ? ` ${capital(definite(used.name))} is shut. Get out through ${definite(spare.name)}.` : "";
  g.emit({ t: "shape", what: "trouble", id: spare?.id ?? used.id, text: `${h.trouble.text}${open}` });
  if (g.area.id === h.place) sendGuards(g, used);
  act(g, h.trouble.do);
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function sendGuards(g: Game, used: Approach): void {
  for (const e of g.d.state.entities as Entity[]) if (e.kind === "enemy" && e.alive && !e.gone) joinWave(g, e);
  const region = g.spec.regions.find((r) => r.id === g.area.regionId);
  const pool = region?.enemies.map((e) => e.enemy).filter((id) => g.spec.enemies.some((e) => e.id === id)) ?? [];
  if (!pool.length) return;
  const at = g.area.anchors[`way:${used.id}`] ?? g.player;
  const n = HEIST.alarmSquad[g.spec.meta.difficulty as keyof typeof HEIST.alarmSquad] ?? HEIST.alarmSquad.standard;
  for (let i = 0; i < n; i++) {
    const ref = pool[i % pool.length]!;
    const flies = !!g.spec.enemies.find((e) => e.id === ref)?.flying;
    const spot = findSpot(g, at.x, at.y, 0.5, 4, flies);
    if (Math.hypot(spot.x - g.player.x, spot.y - g.player.y) < HEIST.alarmDistance) continue;
    const e = spawnEnemy(g, ref, spot.x, spot.y, true);
    if (e) joinWave(g, e);
  }
}

function watch(g: Game): void {
  const h = shapeOf(g);
  const d = data(g);
  if (g.d.state.mode !== "playing") return;
  if (d.waiting) {
    const i = h.intel.find((x) => x.id === d.waiting);
    d.waiting = "";
    if (i) return learn(g, i);
  }
  const trouble = flag(g, SHAPE_FLAG.heistTrouble);
  if (!trouble && (g.d.state.player.inventory[h.target] ?? 0) > 0) return raiseAlarm(g, h);
  if (g.area.regionId === h.place && !trouble) countNotice(g);
  if (trouble && !flag(g, SHAPE_FLAG.heistOut) && (currentRegion(g) === h.out || (g.area.regionId !== h.place && atLandmark(g, h.out)))) setFlagValue(g, SHAPE_FLAG.heistOut, true);
  const here = (g.d.state.tick & 7) === 0 ? h.intel.find((i) => !i.from && !knows(g, i) && (i.at ? near(g, landmarkHere(g, i.at), SHAPE_REACH.intel) : currentRegion(g) === i.region)) : undefined;
  if (here) return learn(g, here);
  lookAtWays(g, h);
}

const landmarkHere = (g: Game, id: string): Vec2 | undefined => g.area.anchors[id];

function syncHeist(g: Game): void {
  const h = shapeOf(g);
  const way = wayOf(g, h);
  const trouble = flag(g, SHAPE_FLAG.heistTrouble);
  const none = !h.intel.some((i) => knows(g, i));
  addTally(g, "alarms", 0);
  g.d.state.shape = {
    kind: "heist",
    step: trouble ? "out" : way ? "job" : none && h.intel.length ? "scout" : "choose",
    intel: h.intel.map((i) => ({ id: i.id, name: i.name, desc: knows(g, i) ? i.desc : "", found: knows(g, i) })),
    approaches: h.approaches.map((a) => ({ id: a.id, name: a.name, desc: a.desc, chosen: a === way, open: flag(g, heistOpenFlag(a.id)), can: !way && askedFor(g, SHAPE_FLAG.heistWay) && hasKit(g, a) && g.area.regionId !== h.place, needs: hasKit(g, a) ? "" : itemCalled(g, a.item) })),
    trouble,
  };
}

function toIntel(p: Planner, i: Intel): Plan | null {
  if (i.from) return p.g.spec.npcs.some((n) => n.id === i.from) ? p.talk(i.from, `about ${definite(i.name)}`) : p.useObject(i.from, 1, "Look at");
  return i.at ? p.reachLandmark(i.at) : p.reachRegion(i.region);
}

function toWay(p: Planner, h: HeistShape, a: Approach): Plan | null {
  for (const [id, area] of Object.entries(p.g.world.areas)) {
    if (id === h.place) continue;
    const e = area.exits.find((x) => x.gate?.ref === heistOpenFlag(a.id));
    if (e) return p.go({ text: `Go to ${definite(a.name)} ${p.c.where(id)} and choose your way into ${placeOf(p.g, h.place)}.`, reason: "", spot: { area: id, ...exitAt(e), label: a.name } });
  }
  return null;
}

FLAG_GUIDES.push((p, f) => {
  const h = heistOf(p.g.spec);
  if (!h) return undefined;
  if (f === SHAPE_FLAG.heistOut) {
    if (!flag(p.g, SHAPE_FLAG.heistTrouble)) return p.acquire(h.target, 1);
    return p.k.regions.has(h.out) ? p.reachRegion(h.out, `Get out to ${placeOf(p.g, h.out)}.`) : p.reachLandmark(h.out);
  }
  const intel = h.intel.find((i) => heistKnowFlag(i.id) === f);
  if (intel) return toIntel(p, intel);
  if (f !== SHAPE_FLAG.heistWay && !h.approaches.some((a) => heistOpenFlag(a.id) === f || heistWayFlag(a.id) === f)) return undefined;
  if (wayOf(p.g, h)) return null;
  const ways = cheapest(p, h.approaches.filter((a) => hasKit(p.g, a)).map((a) => toWay(p, h, a)));
  const left = h.intel.filter((i) => !knows(p.g, i));
  const plan = cheapest(p, left.map((i) => toIntel(p, i)));
  if (!plan) return ways;
  if (!plan.reason) plan.text = say(plan.text, `You know ${h.intel.length - left.length} of ${h.intel.length} things about this job. You can choose a way in at any time.`);
  return plan;
});

registerMechanic({
  id: "heist",
  order: 40,
  on: (spec) => !!heistOf(spec),
  load: thinGuards,
  ui: command,
  world: watch,
  sync: syncHeist,
  signal(g, type, ref) {
    if (type === "interact") met(g, ref);
  },
});
