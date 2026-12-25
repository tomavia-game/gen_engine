import {
  BUILD_TUNING, HOLD, HOLD_CALM_SECONDS, HOLD_ROUND_VAR, SHAPE_FLAG, SHAPE_REACH, holdOf,
  type HoldShape, type ShapeDifficulty, type UiCommand, type Vec2,
} from "@gen/spec";
import type { Entity } from "../../entity";
import type { Game } from "../../game";
import { overlap } from "../../combat/damage";
import { findSpot, setFlagValue, setVar } from "../../logic";
import { SIEGE_HOOKS } from "../../logic/defend";
import { joinWave } from "../../logic/waves";
import { endGame } from "../../modes";
import { missions } from "../../open/missions/data";
import { failStage } from "../../open/missions/stages";
import { spawnEnemy } from "../../spawn";
import { FLAG_GUIDES } from "../../guide/registry";
import { capitalize, definite } from "../../guide/words";
import { knowledge } from "../../guide";
import { itemCount } from "../../guide/names";
import { registerMechanic } from "../systems";
import { buildOf, costOf, heartOf, holdData, hurtBuild, maxHpOf, onPadUsed, placePad, repairCost, runBuilds, standing, worth, type HoldData } from "./build";
import { endingReads } from "./endings";
import { planRound } from "./rounds";
import { setTally } from "./tally";
import { askedFor, chosen, closeSay, openSay } from "./talk";

const MENU = "build";

const shapeOf = (g: Game) => holdOf(g.spec)!;
const by = (g: Game, t: Record<ShapeDifficulty, number>) => t[g.spec.meta.difficulty as ShapeDifficulty] ?? t.standard;
const here = (g: Game) => g.area.regionId === shapeOf(g).region && !!g.area.pads?.length;
const material = (g: Game) => g.d.state.player.inventory[shapeOf(g).material] ?? 0;
const amount = (g: Game, n: number) => itemCount(knowledge(g), shapeOf(g).material, n);
const heartName = (g: Game) => definite(g.spec.objects.find((o) => o.id === shapeOf(g).heart)?.name || "heart");
const calmSeconds = (h: HoldShape) => HOLD_CALM_SECONDS[h.calm as 1 | 2 | 3 | 4 | 5];
const over = (g: Game) => !askedFor(g, SHAPE_FLAG.holdDone) || !!g.d.state.flags[SHAPE_FLAG.holdDone] || !!g.d.state.flags[SHAPE_FLAG.holdLost];

function earn(g: Game, n: number): void {
  const id = shapeOf(g).material;
  g.d.state.player.inventory[id] = Math.max(0, material(g) + n);
}

function begin(g: Game, d: HoldData, h: HoldShape): void {
  d.started = true;
  d.heartMax = d.heartHp = by(g, HOLD.heartHp);
  d.left = calmSeconds(h) * HOLD.firstCalm;
  earn(g, by(g, HOLD.start));
  setVar(g, HOLD_ROUND_VAR, 1);
}

function load(g: Game, fromSave: boolean): void {
  if (!here(g) || fromSave) return;
  const d = holdData(g);
  const h = shapeOf(g);
  if (!d.started) begin(g, d, h);
  d.queue.unshift(...d.alive.map(({ ref, at }) => ({ ref, at })));
  d.alive = [];
  for (const p of g.area.pads!) placePad(g, p);
  const heart = heartOf(g);
  if (heart) (heart.maxHp = d.heartMax), (heart.hp = d.heartHp);
}

export function padHere(g: Game): string {
  let best = "";
  let bd = SHAPE_REACH.pad as number;
  for (const p of g.area.pads ?? []) {
    const r = Math.hypot(p.x - g.player.x, p.y - g.player.y);
    if (r <= bd) (best = p.id), (bd = r);
  }
  return best;
}

function offer(g: Game, pad: string, build: string): { cost: number; can: boolean } {
  const d = holdData(g).pads[pad];
  const b = buildOf(g, build)!;
  const cost = d?.build === build ? repairCost(b, d.hp) : costOf(b);
  return { cost, can: !!d && cost > 0 && cost <= material(g) };
}

export function raise(g: Game, pad: string, build: string): boolean {
  const b = buildOf(g, build);
  const at = g.area.pads?.find((p) => p.id === pad);
  if (!b || !at || !here(g) || over(g) || padHere(g) !== pad) return false;
  const { cost, can } = offer(g, pad, build);
  if (!can) return false;
  earn(g, -cost);
  const d = holdData(g).pads[pad]!;
  const mended = d.build === build;
  d.build = build;
  d.hp = maxHpOf(b);
  placePad(g, at);
  g.emit({ t: "shape", what: "raised", id: pad, text: mended ? `${b.name} is whole again.` : `${b.name} is up.` });
  return true;
}

function startRound(g: Game): boolean {
  const d = holdData(g);
  if (!here(g) || d.state !== "build" || over(g)) return false;
  const plan = planRound(g, d.round);
  d.state = "attack";
  d.queue = plan.queue;
  d.spawnT = 0.5;
  d.left = 0;
  g.emit({ t: "shape", what: "round", id: String(d.round), text: d.round === shapeOf(g).rounds ? "The last attack is coming." : `Attack ${d.round} of ${shapeOf(g).rounds} is coming.` });
  return true;
}

function endRound(g: Game): void {
  const d = holdData(g);
  const h = shapeOf(g);
  if (d.round >= h.rounds) {
    d.state = "done";
    g.emit({ t: "shape", what: "round", id: "done", text: `The last attack is over. ${capitalize(heartName(g))} still stands.` });
    return setFlagValue(g, SHAPE_FLAG.holdDone, true);
  }
  const gives = by(g, HOLD.perRound) + HOLD.perRoundGrowth * (d.round - 1) + standing(g).filter((s) => s.build.kind === "source").reduce((n, s) => n + Math.round(BUILD_TUNING.source.power * worth(s.build)), 0);
  earn(g, gives);
  d.heartHp = Math.min(d.heartMax, d.heartHp + d.heartMax * by(g, HOLD.heartMend));
  g.emit({ t: "shape", what: "round", id: `${d.round}_over`, text: `Attack ${d.round} of ${h.rounds} is over. You get ${amount(g, gives)}.` });
  d.round++;
  setVar(g, HOLD_ROUND_VAR, d.round);
  d.state = "build";
  d.left = calmSeconds(h);
}

function entrance(g: Game, first: number): Vec2 | undefined {
  const all: Vec2[] = [];
  for (let i = 0; g.area.anchors[`hold_from:${i}`]; i++) all.push(g.area.anchors[`hold_from:${i}`]!);
  const own = all[first];
  const clear = (p: Vec2 | undefined) => !!p && Math.hypot(p.x - g.player.x, p.y - g.player.y) > HOLD.spawnClear;
  return clear(own) ? own : all.find(clear) ?? own;
}

function send(g: Game, d: HoldData): void {
  d.spawnT -= g.dt;
  if (d.spawnT > 0 || !d.queue.length || d.alive.length >= HOLD.alive) return;
  d.spawnT = HOLD.spawnGap;
  const next = d.queue.shift()!;
  const at = entrance(g, next.at);
  const def = g.spec.enemies.find((e) => e.id === next.ref);
  if (!at || !def) return;
  const spot = g.side && !def.flying ? { x: at.x, y: at.y } : findSpot(g, at.x, at.y, 0, 2.5, def.flying);
  const e = spawnEnemy(g, next.ref, spot.x, g.side && def.flying ? at.y - 3.5 : spot.y, true);
  if (!e) return;
  joinWave(g, e);
  e.ai.hold = e.ai.always = true;
  d.alive.push({ id: e.id, ref: next.ref, at: next.at });
}

const holdQuest = (g: Game) => g.d.quests.find((q) => q.state === "active" && g.spec.quests.find((x) => x.id === q.id)?.stages[q.stage]?.objective.ref === SHAPE_FLAG.holdDone)?.id ?? "";

function failHere(g: Game, why: string): void {
  holdData(g).fell = true;
  failStage(g, holdQuest(g), why);
}

function standAgain(g: Game): void {
  const d = holdData(g);
  d.fell = false;
  for (const a of d.alive) {
    const e = g.get(a.id);
    if (e) g.remove(e);
  }
  d.alive = [];
  d.queue = [];
  d.state = "build";
  d.left = calmSeconds(shapeOf(g));
  d.heartHp = d.heartMax;
  const heart = heartOf(g);
  if (heart) (heart.hp = d.heartMax), (heart.maxHp = d.heartMax);
}

function returnHere(g: Game): void {
  const rec = g.spec.open ? missions(g).stages[holdQuest(g)] : undefined;
  if (rec && rec.start.area !== g.area.id) rec.start = { area: g.area.id, x: g.player.x, y: g.player.y, vehicle: "" };
}

function heartFalls(g: Game): void {
  const h = shapeOf(g);
  const name = capitalize(heartName(g));
  g.emit({ t: "shape", what: "heart", id: h.heart, text: `${name} is destroyed.` });
  if (g.spec.open && !endingReads(g.spec, SHAPE_FLAG.holdLost)) return failHere(g, `${name} is destroyed.`);
  holdData(g).state = "done";
  setFlagValue(g, SHAPE_FLAG.holdLost, true);
  endGame(g, endingReads(g.spec, SHAPE_FLAG.holdLost) ? "won" : "lost", g.spec.lose.text || `${name} is destroyed.`);
}

function strike(g: Game): void {
  const d = holdData(g);
  const heart = heartOf(g);
  const built = standing(g).filter((s) => s.build.kind !== "trap");
  for (const a of d.alive) {
    const e = g.get(a.id);
    if (!e?.alive || e.spawnT > 0) continue;
    unstick(g, e);
    e.ai.holdT = (e.ai.holdT ?? 0) - g.dt;
    if (e.ai.holdT > 0) continue;
    const reach = (t: Entity) => overlap(g, { ...e, w: e.w + HOLD.hitReach * 2, h: e.h + HOLD.hitReach * 2 }, t, 0);
    const hit = built.find((s) => reach(s.e) && !(e.mask && isFlyer(g, e) && s.build.kind === "wall"));
    const n = Math.max(2, e.dmg * by(g, HOLD.hitShare));
    if (hit) hurtBuild(g, hit.e, n);
    else if (heart && reach(heart)) {
      d.heartHp = Math.max(0, d.heartHp - n);
      heart.hp = d.heartHp;
      heart.hurtT = 0;
      const share = d.heartHp / d.heartMax;
      if (share <= 0.5 && !d.told) {
        d.told = true;
        g.emit({ t: "shape", what: "heart", id: shapeOf(g).heart, text: `${capitalize(heartName(g))} has lost half its strength.` });
      }
      if (d.heartHp <= 0) return heartFalls(g);
    } else continue;
    e.ai.holdT = HOLD.hitGap;
  }
}

function unstick(g: Game, e: Entity): void {
  const ai = e.ai as Record<string, unknown> & { sx?: number; sy?: number; still?: number; path?: number[] };
  if (ai.sx === undefined || Math.hypot(e.x - ai.sx, e.y - ai.sy!) > 0.3 || (e.ai.holdT ?? 0) > 0 || (e.ai.see && e.ai.pdist < 5) || e.stunT > 0) {
    ai.sx = e.x;
    ai.sy = e.y;
    ai.still = 0;
    return;
  }
  if ((ai.still = (ai.still ?? 0) + g.dt) < HOLD.stuckAfter) return;
  ai.still = 0;
  const next = ai.path?.[3];
  if (next === undefined) return;
  e.x = (next % g.grid.w) + 0.5;
  e.y = Math.floor(next / g.grid.w) + (g.side ? 1 : 0.5);
}

const isFlyer = (g: Game, e: Entity) => !!g.spec.enemies.find((x) => x.id === e.ref)?.flying;

function edgeOf(g: Game, t: Entity, e: Entity): Vec2 {
  const r = ((t.w + e.w) / 2) * 0.95;
  if (g.side) return { x: t.x + (e.x >= t.x ? 1 : -1) * Math.max(0.2, r - (e.id % 4) * 0.22), y: t.y - (isFlyer(g, e) ? t.h * 0.6 : 0) };
  const a = e.id * 2.4;
  return { x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r };
}

SIEGE_HOOKS.push((g, e) => {
  if (!e.ai.hold || !holdOf(g.spec)) return undefined;
  const t = preyOf(g, e);
  return t ? edgeOf(g, t, e) : t;
});

function preyOf(g: Game, e: Entity): Entity | null | undefined {
  const heart = heartOf(g);
  if (!heart) return undefined;
  const dist = (t: Vec2) => Math.hypot(t.x - e.x, t.y - e.y);
  const built = standing(g);
  const lure = built.filter((s) => s.build.kind === "lure" && dist(s.e) <= BUILD_TUNING.lure.range).sort((a, b) => dist(a.e) - dist(b.e))[0];
  if (lure) return lure.e;
  const above = g.side && !isFlyer(g, e) && Math.abs(e.ai.pdy ?? 0) > HOLD.reachUp;
  if (e.ai.see && e.ai.pdist <= HOLD.notice && !above) return null;
  if (!isFlyer(g, e)) {
    const toHeart = dist(heart);
    const wall = built.filter((s) => s.build.kind === "wall" && dist(s.e) <= BUILD_TUNING.wall.range && Math.hypot(s.e.x - heart.x, s.e.y - heart.y) < toHeart).sort((a, b) => dist(a.e) - dist(b.e))[0];
    if (wall) return wall.e;
  }
  return heart;
}

function inYard(g: Game): boolean {
  if (!g.area.sites?.length) return true;
  const r = g.area.rooms.find((x) => x.beat === "hold")?.rect;
  const { x, y } = g.player;
  return !r || (x > r.x && x < r.x + r.w && y > r.y && y <= r.y + r.h + 1);
}

function tick(g: Game): void {
  if (!here(g) || over(g) || g.d.state.mode !== "playing") return;
  const d = holdData(g);
  returnHere(g);
  if (d.fell) standAgain(g);
  runBuilds(g);
  if (d.state === "build") {
    if (!d.reached && !(d.reached = inYard(g))) return;
    d.left -= g.dt;
    if (d.left <= 0) startRound(g);
    return;
  }
  d.left += g.dt;
  send(g, d);
  strike(g);
  if (over(g)) return;
  d.alive = d.alive.filter((a) => {
    const e = g.get(a.id);
    if (e?.alive && d.left > HOLD.giveUp) g.remove(e);
    return !!e?.alive && !e.gone;
  });
  if (!d.queue.length && !d.alive.length) endRound(g);
}

function killed(g: Game, ref: string): void {
  if (!here(g) || holdData(g).state !== "attack") return;
  const def = g.spec.enemies.find((e) => e.id === ref);
  earn(g, (def?.toughness ?? 1) >= 4 ? HOLD.perHeavy : HOLD.perKill);
}

interface Choice {
  build?: string;
  start?: boolean;
}

function choices(g: Game, pad: string): { text: string; enabled: boolean; does: Choice }[] {
  const d = holdData(g);
  const out = shapeOf(g).builds.map((b) => {
    const { cost, can } = offer(g, pad, b.id);
    const same = d.pads[pad]?.build === b.id;
    return { text: same ? (cost ? `Mend ${definite(b.name)}: ${cost}` : `${b.name} is whole.`) : `${b.name}: ${cost}`, enabled: can, does: { build: b.id } as Choice };
  });
  if (d.state === "build") out.push({ text: "Start the attack now.", enabled: true, does: { start: true } });
  return [...out, { text: "Leave it.", enabled: true, does: {} }];
}

onPadUsed((g, pad) => {
  if (over(g)) return;
  holdData(g).menu = pad;
  const list = choices(g, pad);
  const b = buildOf(g, holdData(g).pads[pad]?.build ?? "");
  openSay(g, {
    id: MENU, who: "sign", name: b?.name ?? "Empty ground",
    text: `You have ${amount(g, material(g))}. ${b ? "You can mend this or put up something else." : "What goes up here?"}`,
    choices: list.map(({ text, enabled }) => ({ text, enabled })),
  });
});

function command(g: Game, cmd: UiCommand): boolean {
  if (cmd.type === "raise") return raise(g, cmd.pad, cmd.build);
  if (cmd.type === "begin_round") return g.d.state.mode === "playing" && startRound(g);
  const i = chosen(g, cmd, MENU);
  if (i < 0) return false;
  const pad = holdData(g).menu;
  const pick = choices(g, pad)[i]?.does;
  closeSay(g, MENU);
  if (pick?.build) raise(g, pad, pick.build);
  else if (pick?.start) startRound(g);
  return true;
}

function sync(g: Game): void {
  const h = shapeOf(g);
  const d = holdData(g);
  const plan = d.started && d.state === "build" && here(g) ? planRound(g, d.round) : null;
  const at = here(g) ? padHere(g) : "";
  const built = here(g) ? standing(g).length : Object.values(d.pads).filter((p) => p.build).length;
  setTally(g, "built", built);
  g.d.state.shape = {
    kind: "hold", round: d.round, of: h.rounds, state: d.state,
    left: d.state === "build" ? Math.max(0, Math.ceil(d.left)) : d.queue.length + d.alive.length,
    heart: { hp: Math.ceil(d.heartHp), maxHp: d.heartMax, entity: heartOf(g)?.id ?? 0 },
    material: material(g),
    pads: (g.area.regionId === h.region ? g.area.pads ?? [] : []).map((p) => ({ id: p.id, x: p.x, y: p.y, built: d.pads[p.id]?.build ?? "", hp: d.pads[p.id]?.build ? Math.max(0, d.pads[p.id]!.hp / maxHpOf(buildOf(g, d.pads[p.id]!.build)!)) : 0 })),
    at,
    coming: plan ? plan.coming : [],
    from: plan ? plan.from.map((i) => ({ ...g.area.anchors[`hold_from:${i}`]! })) : [],
    menu: h.builds.map((b) => ({ build: b.id, name: b.name, desc: b.desc, ...offer(g, at, b.id) })),
  };
}

function strayFoe(g: Game, d: HoldData): Entity | undefined {
  const heart = heartOf(g);
  if (!heart) return undefined;
  const list = d.alive.flatMap((a) => g.get(a.id) ?? []).filter((e) => e.alive && e.spawnT <= 0);
  const gap = (e: Entity) => Math.hypot(e.x - heart.x, e.y - heart.y);
  if (!list.length || (d.queue.length && list.every((e) => gap(e) > HOLD.meet))) return undefined;
  return list.sort((a, b) => gap(a) - gap(b))[0];
}

FLAG_GUIDES.push((p, f) => {
  const h = holdOf(p.g.spec);
  if (!h || f !== SHAPE_FLAG.holdDone) return undefined;
  if (p.g.area.regionId !== h.region) return p.reachRegion(h.region);
  const d = holdData(p.g);
  const heart = heartOf(p.g);
  const name = heartName(p.g);
  const foe = d.state === "attack" ? strayFoe(p.g, d) : undefined;
  if (foe) return { text: `Keep the attackers away from ${name}.`, reason: "", spot: { area: p.c.area, x: foe.x, y: foe.y, label: "the attackers", entity: foe.id } };
  if (d.state !== "build") return heart ? { text: `Keep the attackers away from ${name}.`, reason: "", spot: { area: p.c.area, x: heart.x, y: heart.y, label: name, entity: heart.id } } : null;
  const cheapest = Math.min(...h.builds.map(costOf));
  const free = (p.g.area.pads ?? []).filter((x) => !d.pads[x.id]?.build).sort((a, b) => Math.hypot(a.x - p.c.px, a.y - p.c.py) - Math.hypot(b.x - p.c.px, b.y - p.c.py))[0];
  if (free && material(p.g) >= cheapest) return { text: `Go to an empty building place near ${name} and put something up before attack ${d.round} of ${h.rounds}.`, reason: "", spot: { area: p.c.area, x: free.x, y: free.y, label: "a building place" } };
  return { text: `Get ready near ${name}. Attack ${d.round} of ${h.rounds} is next.`, reason: "", spot: heart ? { area: p.c.area, x: heart.x, y: heart.y, label: name } : null };
});

registerMechanic({
  id: "hold",
  order: 40,
  on: (spec) => !!holdOf(spec),
  load,
  ui: command,
  world: tick,
  sync,
  frozen: (g, e) => e.kind === "object" && e.ref === shapeOf(g).heart,
  signal(g, type, ref) {
    if (type === "enemy_defeated") killed(g, ref);
  },
});

