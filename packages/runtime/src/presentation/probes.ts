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
import type { EntityView, GameSpec, SimEvent, SimState } from "@gen/spec";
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

export const EVENT_PROBES = { fx2, fx3, audio, hud } as const;
export const ENTITY_PROBES = { sirenLoop, fireLoop, fuseLoop, sputter, vehicleBlast } as const;
export type EventProbeName = keyof typeof EVENT_PROBES;
export type EntityProbeName = keyof typeof ENTITY_PROBES;
