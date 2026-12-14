/**
 * Probes: feed one sample event or entity into the REAL handler of a presenter with a
 * recording sink, and report what it showed or played. Headless (Node): the 2D and 3D
 * effect handlers get fake particle pools, the audio mapper is pure, the HUD's notice
 * queue is plain data.
 *
 * The open-world renderers run the same effect handlers as the regional ones: Renderer2D
 * and Renderer3D call `fx.handle(ev)` for every event before any open-world layer
 * (coverage.test.ts checks those call sites), so `fx2` and `fx3` probe all four renderers'
 * event effects. What only the open layers add is held to source checks.
 */
import { Flag, type EntityView, type GameSpec, type SimEvent, type SimState } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { PALETTES } from "@gen/design";
import { biomeLook } from "../assets/biomes";
import { rng } from "../assets/hash";
import { Fx } from "../render2d/fx";
import { Fx3 } from "../render3d/fx";
import type { Particles as Particles3 } from "../render3d/particles";
import { EventMapper } from "../audio/sfx/mapping";
import { engineSputters, nearestSiren } from "../audio/open/loops";
import { nearestFire, nearestFuse } from "../audio/fire";
import { enemy, entity, testState } from "../audio/testkit";
import { Notices } from "../ui/notices";
import { handleOpenEvents, lastMoney } from "../ui/open/status";
import { fleshEvent, type FleshFx } from "../render2d/open/flesh2d/events";
import { emptyPlan, planFlesh } from "../render2d/open/flesh2d/plan";
import { topLook, topLookInit } from "../render2d/open/flesh2d/look";
import { mockOpenState, mockOpenWorld } from "../render2d/open/mock";
import { vehEvent, type VehSink } from "../render2d/open/vehfx";
import { BlastClaims, vehLook } from "../render2d/open/wreck2d";

export interface ProbeResult {
  shown: boolean;
  /** What happened, in a few words, for the report: "12 particles, trauma, flash". */
  what: string;
}

export type EventProbe = (ev: SimEvent) => ProbeResult;
export type EntityProbe = (e: EntityView) => ProbeResult;

const spec: GameSpec = OPEN_FIXTURES.open_saltmarrow!;

function summary(parts: [string, number | boolean][]): ProbeResult {
  const on = parts.filter(([, v]) => (typeof v === "number" ? v > 0 : v));
  return { shown: on.length > 0, what: on.map(([k, v]) => (typeof v === "number" ? `${v} ${k}` : k)).join(", ") || "nothing" };
}

/** The 2D renderers' effects (render2d/fx.ts): particles, damage numbers, trauma, flash, temporary lights. */
export const fx2: EventProbe = (ev) => {
  let emitted = 0, trauma = 0, broke = 0;
  const num = { t: { text: "", style: {}, visible: false }, x: 0, y: 0, vy: 0, life: 1, max: 1, big: false };
  // Built without its constructor, which installs a bitmap font through the DOM; every field the
  // constructor and initialisers set is set here, the handler code is the real one.
  const fx = Object.create(Fx.prototype) as Fx;
  Object.assign(fx, {
    nums: [num], lights: [], r: rng(99), flashColor: 0xffffff, flashAmt: 0, flashDecay: 4,
    onBreak: () => broke++,
    ps: { reset: () => ({}), emit: () => emitted++ },
    tex: { particle: { smoke: {}, spark: {}, ring: {}, star: {}, shard: {}, dot: {} }, glow: {} },
    palette: PALETTES[0]!, look: biomeLook("forest"), view: "top",
    cam: { addTrauma: (t: number) => (trauma += t) },
  });
  fx.handle(ev);
  return summary([["particles", emitted], ["damage number", num.life < num.max], ["trauma", trauma > 0], ["flash", fx.flashAmt > 0], ["light", fx.lights.length], ["terrain break", broke]]);
};

/** The 3D renderers' effects (render3d/fx.ts). */
export const fx3: EventProbe = (ev) => {
  let emitted = 0, numbers = 0, broke = 0;
  const ps = { make: () => ({}), emit: () => emitted++ } as unknown as Particles3;
  const fx = new Fx3(ps, PALETTES[0]!, biomeLook("forest"), "high");
  fx.number = () => numbers++;
  fx.onBreak = () => broke++;
  fx.handle(ev);
  return summary([["particles", emitted], ["damage number", numbers], ["trauma", fx.trauma > 0], ["flash", fx.flashAmt > 0], ["light", fx.lights.length], ["terrain break", broke]]);
};

const audioState = testState({ entities: [entity({}), enemy(2, 12), entity({ id: 7, kind: "boss", x: 14 }), entity({ id: 4, kind: "npc", x: 11 })] });

/** Sound effects (audio/sfx/mapping.ts), the only event path into audio besides music mood. */
export const audio: EventProbe = (ev) => {
  const calls = new EventMapper(spec).map([ev], audioState, 0);
  return { shown: calls.length > 0, what: calls.map((c) => c.sound).join(", ") || "silent" };
};

/** HUD notices (ui/notices.ts and ui/open/status.ts): cards, toasts, barks, counters. */
export const hud: EventProbe = (ev) => {
  const n = new Notices(() => 1000);
  const pushed: string[] = [];
  const push = n.push.bind(n);
  n.push = (lane, input) => {
    pushed.push(lane);
    push(lane, input);
  };
  const before = { hurt: n.hurtAt, end: n.endText, q: Object.keys(n.questFlash).length, bump: Object.keys(n.bump).length };
  n.handle([ev], spec);
  handleOpenEvents(n, [ev], spec, 1000);
  return summary([
    [`notice (${pushed.join(", ")})`, pushed.length],
    ["hurt vignette", n.hurtAt !== before.hurt],
    ["end text", n.endText !== before.end],
    ["tracker flash", Object.keys(n.questFlash).length - before.q],
    ["counter bump", Object.keys(n.bump).length - before.bump],
    ["money rise", !!lastMoney(n)],
  ]);
};

/** Continuous open-world sounds that follow entity state (audio/open/loops.ts). */
export const sirenLoop: EntityProbe = (e) => {
  const st: SimState = { ...audioState, entities: [entity({}), e] };
  const s = nearestSiren(st);
  return { shown: !!s, what: s ? "siren loop" : "silent" };
};

/** The fire crackle loop for anything burning near the camera (audio/fire.ts). */
export const fireLoop: EntityProbe = (e) => {
  const f = nearestFire({ ...audioState, entities: [entity({}), e] });
  return { shown: !!f, what: f ? "fire crackle loop" : "silent" };
};

/** The burning-vehicle loop for the fuse: crackle and a hiss rising to the blast (audio/fire.ts). */
export const fuseLoop: EntityProbe = (e) => {
  const f = nearestFuse({ ...audioState, entities: [entity({}), e] });
  return { shown: !!f, what: f ? `fuse loop (crackle, hiss at ${Math.round(f.fuse * 100)}%)` : "silent" };
};

/** The engine of the vehicle the player drives, sputtering at the smoking stage (audio/open/loops.ts). */
export const sputter: EntityProbe = (e) => {
  const vehicle = { entity: e.id, ref: e.ref, name: "", kind: "car", hp: e.hp, maxHp: e.maxHp, speed: 4, maxSpeed: 10, owned: true, weapon: "" };
  const st = { ...audioState, entities: [entity({}), e], open: { vehicle } } as unknown as SimState;
  const on = engineSputters(st);
  return { shown: on, what: on ? "engine sputter" : "steady engine" };
};

/** A vehicle going up: the sim's tick (explosion with source, destruct to wreck) through the real mapper. */
export const vehicleBlast: EntityProbe = (e) => {
  const tick: SimEvent[] = [
    { t: "explosion", x: e.x, y: e.y, r: 2.5, element: "fire", source: e.id },
    { t: "destruct", id: e.id, kind: "vehicle", ref: e.ref, stage: "wreck", from: "burning", x: e.x, y: e.y, dir: 0, cause: "blast" },
  ];
  const calls = new EventMapper(spec).map(tick, audioState, 0);
  const blast = calls.some((c) => c.sound === "veh_blast" && c.duck);
  return { shown: blast, what: calls.map((c) => `${c.sound}${c.duck ? " (ducks the rest)" : ""}`).join(", ") || "silent" };
};

/* ------------------------------------------------- the 2D open-world flesh layer */

const valeSpec: GameSpec = OPEN_FIXTURES.open_sundered_vale!;
let fleshBase: { city: SimState; vale: SimState } | null = null;
/** A state of the mock open world (render2d/open/mock.ts), built once and cloned per probe. */
function fleshState(survival: boolean): SimState {
  fleshBase ??= {
    city: mockOpenState(spec, mockOpenWorld(spec), 12),
    vale: mockOpenState(valeSpec, mockOpenWorld(valeSpec), 12),
  };
  return structuredClone(survival ? fleshBase.vale : fleshBase.city);
}

/** The state an event leaves behind for the layer to draw: the speaker's line, the companion, the watchers, the line out. */
function stateAfter(ev: SimEvent, st: SimState): void {
  const o = st.open!;
  const me = st.entities.find((e) => e.id === st.player.entity)!;
  const ents = st.entities as EntityView[];
  const npc = (over: Partial<EntityView>): EntityView => {
    const e: EntityView = { ...me, id: 900 + ents.length, kind: "npc", ref: "x", x: me.x + 2, y: me.y + 1, flags: 0, ...over };
    ents.push(e);
    return e;
  };
  switch (ev.t) {
    case "say": npc({ id: ev.id, say: ev.text }); break;
    case "world_event": if (ev.state === "start") o.event = { kind: ev.kind, text: ev.text, x: ev.x, y: ev.y, timeLeft: 20 }; break;
    case "companion": {
      const e = npc({ ref: ev.npc, flags: ev.state === "left" ? 0 : Flag.Ally });
      if (ev.state === "left") break;
      o.companions = [{ npc: ev.npc, name: ev.npc, entity: e.id, hp: 10, maxHp: 10, state: ev.state === "down" ? "down" : "follow" }];
      break;
    }
    case "stealth": {
      const notice = ev.state === "spotted" ? 1 : ev.state === "noticed" ? 0.6 : 0;
      const w = npc({ kind: "enemy" });
      o.stealth = { sneaking: true, notice, watchers: [{ entity: w.id, x: w.x, y: w.y, dir: Math.PI, range: 6, cone: 60, notice }] };
      break;
    }
    case "tame": npc({ kind: "creature", ref: ev.creature, flags: Flag.Tame | Flag.Ally }); break;
    case "grown": o.needs = { crops: [ev.x, ev.y, 3, 3] }; break;
    case "fish": if (ev.state === "cast" || ev.state === "bite") o.needs = { fishing: { state: ev.state === "bite" ? "bite" : "wait", x: me.x + 3, y: me.y } }; break;
  }
}

/**
 * The 2D open-world fallback's layer for the fleshed-out systems (render2d/open/flesh2d/): the
 * event's one-shot effects through a recording sink, and what the layer's plan draws for the state
 * the event leaves behind (bubbles, badges, cones, the event beacon, the fishing line, crops).
 */
export const flesh2d: EventProbe = (ev) => {
  const survival = ev.t === "tame" || ev.t === "grown" || ev.t === "fish" || ev.t === "block";
  const st = fleshState(survival);
  stateAfter(ev, st);
  let calls = 0;
  const lights: FleshFx["lights"] = [];
  const count = () => void calls++;
  const sink: FleshFx = { dust: count, sparks: count, ring: count, glow: count, stars: count, debris: count, droplets: count, handle: count, lights };
  fleshEvent(sink, ev, { state: st, spec: survival ? valeSpec : spec, water: 0x3a7ab0, bobber: null });
  const p = planFlesh(st, emptyPlan());
  return summary([
    ["effects", calls], ["temporary light", lights.length],
    ["bubble", p.nBubbles], ["badge", p.nBadges], ["sight cone", p.nCones], ["alert", p.cones.slice(0, p.nCones).filter((c) => c.alert).length],
    ["event beacon", p.beacon.on], ["fishing line", p.line.on], ["crop", p.crops.length / 4],
  ]);
};

/** How the 2D open-world fallback draws an entity with a flag: its badge in the flesh plan, and its top-view look (lift, dimming). */
export const look2d: EntityProbe = (e) => {
  const st = fleshState(false);
  (st.entities as EntityView[]).push(e);
  const p = planFlesh(st, emptyPlan());
  const badge = p.badges.slice(0, p.nBadges).find((b) => b.id === e.id);
  const l = topLook(e.flags, e.z, topLookInit());
  return summary([
    [`badge ${badge?.kind ?? ""}`.trim(), !!badge], ["roof lift and drop shadow", l.shadowDx > 0 && l.z < e.z], ["dimmed and crouched", l.alpha < 1 && l.squash < 0],
  ]);
};

/**
 * The 2D open-world fallback's vehicle effects (render2d/open/vehfx.ts): the event through a
 * recording sink, with a vehicle of the layer's at the event's place (an explosion's `source`).
 */
export const veh2d: EventProbe = (ev) => {
  const calls: Record<string, number> = {};
  const c = (n: string) => () => void (calls[n] = (calls[n] ?? 0) + 1);
  const lights: VehSink["lights"] = [];
  const s: VehSink = {
    lights, dust: c("dust"), sparks: c("sparks"), ring: c("ring"), glow: c("glow"), flame: c("flame"), puff: c("smoke"), flash: c("flash"), handle: c("shake"),
    flipbook: () => false, piece: c("debris"), column: c("smoke column"), scorch: c("scorch"), skid: c("skid mark"),
  };
  const x = "x" in ev ? (ev.x as number) : 0, y = "y" in ev ? (ev.y as number) : 0;
  vehEvent(s, ev.t === "explosion" ? { ...ev, source: ev.source ?? 1 } : ev, () => ({ x, y, dir: 0.4, len: 1.9, wid: 1, speed: 10 }), new BlastClaims(), "high");
  return summary([...Object.entries(calls), ["temporary light", lights.length]]);
};

/** How the 2D fallback draws a vehicle entity (render2d/open/wreck2d.vehLook): body mode, smoke, flames, fire light, lamps. */
export const stage2d: EntityProbe = (e) => {
  const l = vehLook(e, 0, "high");
  return summary([
    [`${l.stage} body (${l.mode})`, l.mode !== "paint" || l.tint !== 0xffffff], ["smoke/s", Math.round(l.fx.smoke)], ["flames/s", Math.round(l.fx.flames)],
    ["sparks", l.fx.sparks > 0], ["fire light", l.fx.light > 0], ["lamps off", !l.fx.lamps],
  ]);
};

export const EVENT_PROBES = { fx2, fx3, audio, hud, flesh2d, veh2d } as const;
export const ENTITY_PROBES = { sirenLoop, fireLoop, fuseLoop, sputter, vehicleBlast, look2d, stage2d } as const;
export type EventProbeName = keyof typeof EVENT_PROBES;
export type EntityProbeName = keyof typeof ENTITY_PROBES;
