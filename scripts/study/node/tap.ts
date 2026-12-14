/**
 * Hooks the study puts around the verify bots without changing any package:
 *
 * - `tapSim(sim)` wraps one sim instance's `drainEvents` and `load` so every event the bot
 *   drains is seen here too: player deaths with where they happened and what hit last, and
 *   sim saves taken at moments the browser step wants to start from. The regional bot tests
 *   jumps by save, step and load (forward-model trials); everything recorded after the tick
 *   a `load` returns to is dropped, so only what really happened stays.
 * - A wall-clock cap: `Bot.prototype.step` (the one step both bots go through) throws
 *   `WallCap` once the deadline passes. The bots' run loops catch it and end the run as an
 *   error, which the study reports as a cap, not a crash.
 * - Rolling logs: the bots keep only their first 400 or 600 decision lines; `say` is also
 *   copied into a ring of the last lines, which is what a stuck run needs.
 */
import { districtAt, Flag, type BuiltWorld, type GameSpec, type Sim, type SimEvent } from "../../../packages/spec/src/index.ts";
import { Bot } from "../../../packages/verify/src/dynamic/bot.ts";
import { OpenBot } from "../../../packages/verify/src/dynamic/open/bot.ts";

export class WallCap extends Error {
  constructor(ms: number) {
    super(`study wall-clock cap of ${Math.round(ms / 1000)}s reached`);
  }
}
export const isCap = (error: string | undefined) => !!error && error.startsWith("study wall-clock cap");

/** Entity kinds that can hurt the player. */
const THREATS = new Set(["enemy", "boss", "projectile", "zone", "vehicle", "creature"]);

let deadline = Infinity;
let capMs = 0;
let steps = 0;
const RING = 60;
let ring: string[] = [];
/** Whose decision lines the ring keeps: the regional bot's, or the open-world bot's (its body's are repeats). */
let source: "bot" | "open" = "bot";

/** Arm the cap for the next run (wall-clock milliseconds from now) and clear the rolling log. */
export function arm(ms: number, from: "bot" | "open" = "bot"): void {
  source = from;
  capMs = ms;
  deadline = performance.now() + ms;
  ring = [];
}
export function disarm(): void {
  deadline = Infinity;
}
/** The last decision-log lines of the run since `arm`. */
export const lastLines = (n = 40) => ring.slice(-n);

let patched = false;
export function patchBots(): void {
  if (patched) return;
  patched = true;
  const step = Bot.prototype.step;
  Bot.prototype.step = function (this: Bot, input) {
    if ((++steps & 255) === 0 && performance.now() > deadline) throw new WallCap(capMs);
    step.call(this, input);
  };
  const push = (line: string) => {
    ring.push(line);
    if (ring.length > RING * 2) ring = ring.slice(-RING);
  };
  const say = Bot.prototype.say;
  Bot.prototype.say = function (this: Bot, msg: string) {
    if (source === "bot") push(`[${(this.tick / 60).toFixed(1)}s ${this.sim.state.areaId}] ${msg}`);
    say.call(this, msg);
  };
  const osay = OpenBot.prototype.say;
  OpenBot.prototype.say = function (this: OpenBot, msg: string) {
    if (source === "open") push(`[${(this.tick / 60).toFixed(1)}s ${this.real.state.areaId}] ${msg}`);
    osay.call(this, msg);
  };
}

export interface Death {
  /** Simulated seconds since the sim started, and the tick. */
  t: number;
  tick: number;
  area: string;
  /** Region (regional games) or district (open worlds) under the player. */
  region: string;
  x: number;
  y: number;
  /** The nearest threat when the player was last hurt, within three seconds: "enemy:moss_crab", "boss:gorvald", "projectile:…". */
  by: string;
  /** The engine's own death text (state.deathText), when it wrote one. */
  text: string;
  /** What the player was meant to be doing: the guide's instruction. */
  doing: string;
  /** Open worlds: the mission and stage running. */
  mission?: string;
}

export interface SavedState {
  key: string;
  tick: number;
  label: string;
  save: string;
}

export interface Tap {
  deaths: Death[];
  /** Saves by key, the first time each key was reached (and not rolled back). */
  saves(): SavedState[];
  /** Ask for a save under `key` (kept only the first time per key). */
  snap(key: string, label: string): void;
  /** Forget deaths and saves (a chained sim starts its next mission run). */
  reset(): void;
  /** Called after every drain (state is the tick just stepped). */
  onDrain?: (events: SimEvent[]) => void;
}

export function tapSim(sim: Sim, spec: GameSpec, world: BuiltWorld): Tap {
  const deaths: Death[] = [];
  let saved: SavedState[] = [];
  let lastHit = { by: "", tick: -1e9 };
  let wasDead = false;
  const realDrain = sim.drainEvents.bind(sim);
  const realLoad = sim.load.bind(sim);
  const tap: Tap = {
    deaths,
    saves: () => {
      const seen = new Set<string>();
      return saved.filter((s) => !seen.has(s.key) && (seen.add(s.key), true));
    },
    reset() {
      deaths.length = 0;
      saved = [];
    },
    snap(key, label) {
      if (saved.some((s) => s.key === key)) return;
      saved.push({ key, tick: sim.state.tick, label, save: sim.save() });
    },
  };
  const where = (x: number, y: number) => {
    const a = world.areas[sim.state.areaId];
    if (!a) return sim.state.areaId;
    return a.open ? districtAt(a, x, y) || a.regionId : a.regionId;
  };
  (sim as { drainEvents: () => SimEvent[] }).drainEvents = () => {
    const ev = realDrain();
    const st = sim.state;
    const me = st.entities.find((e) => e.kind === "player");
    for (const e of ev) {
      if (e.t === "player_hurt" && me) {
        // The event carries no source: the nearest threat when it landed (what the bots' debug log does too).
        let best = "", bd = 6;
        for (const x of st.entities) {
          if (x.id === me.id || !THREATS.has(x.kind) || (x.kind === "vehicle" && Math.hypot(x.vx, x.vy) < 1)) continue;
          if ((x.kind === "enemy" || x.kind === "creature") && !(x.flags & Flag.Hostile)) continue;
          const d = Math.hypot(x.x - e.x, x.y - e.y);
          if (d < bd) {
            bd = d;
            best = `${x.kind}:${x.ref}${x.kind === "projectile" || x.kind === "zone" ? (x.variant ? ` (${x.variant})` : "") : ""}`;
          }
        }
        lastHit = { by: best || (st.boss ? `unseen (boss ${st.boss.ref} in the fight)` : "nothing near (a hazard, the cold, a status)"), tick: st.tick };
      } else if (e.t === "death" && e.kind === "player") {
        const q = st.quests.find((x) => x.state === "active" && (x.kind || x.main));
        deaths.push({
          t: Math.round(st.tick / 6) / 10, tick: st.tick, area: st.areaId, region: where(e.x, e.y), x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10,
          by: st.tick - lastHit.tick <= 180 ? lastHit.by : "no hit in the last 3 s (a fall, a hazard or a timer)",
          text: st.deathText ?? "", doing: st.guide?.instruction ?? "",
          ...(st.open && q ? { mission: `${q.id} stage ${q.stage + 1}` } : {}),
        });
      }
    }
    // deathText is written once the player is down: fill it in on the first tick it shows.
    const dead = st.mode === "dead";
    if (dead && !wasDead && deaths.length && !deaths[deaths.length - 1]!.text) deaths[deaths.length - 1]!.text = st.deathText ?? "";
    wasDead = dead;
    tap.onDrain?.(ev);
    return ev;
  };
  (sim as { load: (s: string) => void }).load = (s: string) => {
    realLoad(s);
    // A trial was rolled back: forget what it did.
    const t = sim.state.tick;
    while (deaths.length && deaths[deaths.length - 1]!.tick > t) deaths.pop();
    saved = saved.filter((x) => x.tick <= t);
    if (lastHit.tick > t) lastHit = { by: "", tick: -1e9 };
  };
  return tap;
}
