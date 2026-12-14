/**
 * Telemetry from bots: a playtest bot plays a game headless and the recorder turns the
 * play into batches, exactly as it would in the browser. The aggregator's tests and the
 * export's bot baselines are made with this.
 *
 * Imports @gen/verify, so it is kept out of `record/index.ts` and the package index: the
 * browser must never bundle the bots. Import it as `@gen/telemetry/record/botSession`.
 *
 * How the play is observed without touching verify: the bot plays a tapped Sim that logs
 * every committed input (and injection). The regional bot tests jumps and dodges as
 * experiments on the live sim (save, step, load back), so the log is rolled back with
 * the sim: each `save()` remembers the log's length and `load()` truncates to it. After
 * the run a second sim, made from the same spec, world and seed, replays the log tick by
 * tick and feeds the recorder with its real state and events. The sim is deterministic,
 * so the replay is the game the bot played; `faithful` confirms it by comparing the two
 * sims' saves at the end.
 */
import {
  TELEMETRY_LIMITS, TICK_HZ, type BuiltWorld, type GameSpec, type Injection, type InputFrame, type Sim, type SimEvent,
  type TelemetryBatch,
} from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { Bot, type PlaytestRun } from "@gen/verify/dynamic/bot";
import { planHints, playCap } from "@gen/verify/dynamic/shared";
import { runStatic } from "@gen/verify/static";
import { missionPlan } from "@gen/verify/open/plan";
import { playMission, runOrder, startInjection, startPlacement, type MissionRun } from "@gen/verify/dynamic/open/playtest";
import { createRecorder } from "./recorder";
import type { Recorder, SessionHeader } from "./types";

type Op = { input: InputFrame } | { inject: Injection };

/** Saves kept for roll-back; older ones are forgotten (a load of one is reported as unfaithful). */
const MARKS = 512;

/** A Sim that logs committed inputs and injections and rolls the log back with `load`. */
export class TapSim implements Sim {
  readonly log: Op[] = [];
  private readonly marks = new Map<string, number>();
  /** A load of a save the tap no longer knows: the log may not match the sim any more. */
  lost = false;

  constructor(readonly real: Sim) {}

  get spec(): GameSpec {
    return this.real.spec;
  }
  get world(): BuiltWorld {
    return this.real.world;
  }
  get state() {
    return this.real.state;
  }
  step(input: InputFrame): void {
    this.log.push({ input: { ...input, ...(input.cursor ? { cursor: { ...input.cursor } } : {}) } });
    this.real.step(input);
  }
  drainEvents(): SimEvent[] {
    return this.real.drainEvents();
  }
  inject(i: Injection): void {
    this.log.push({ inject: structuredClone(i) });
    this.real.inject(i);
  }
  save(): string {
    const s = this.real.save();
    this.marks.delete(s);
    this.marks.set(s, this.log.length);
    if (this.marks.size > MARKS) this.marks.delete(this.marks.keys().next().value!);
    return s;
  }
  load(saved: string): void {
    const n = this.marks.get(saved);
    if (n === undefined) this.lost = true;
    else this.log.length = n;
    this.real.load(saved);
  }
  solidAt(x: number, y: number): boolean {
    return this.real.solidAt(x, y);
  }
  blockAt(x: number, y: number): string {
    return this.real.blockAt?.(x, y) ?? "";
  }
}

export interface BotSessionOptions {
  seed?: number;
  skill?: "low" | "mid" | "high";
  /** Overrides of the made-up session header (game id, device, ...). */
  header?: Partial<SessionHeader>;
  /** Cap on simulated seconds (default: the playtest cap for the game). */
  maxSeconds?: number;
  /** Simulated seconds between batches (default TELEMETRY_LIMITS.flushSeconds). */
  flushSeconds?: number;
}

export interface Replay {
  batches: TelemetryBatch[];
  /** Ticks replayed. */
  ticks: number;
  /** The replayed sim ended in exactly the state the bot's sim did. */
  faithful: boolean;
}

export interface BotSession extends Replay {
  run: PlaytestRun;
  /** The committed inputs, to replay the same game again (benchmarks, other recorders). */
  tap: TapSim;
  spec: GameSpec;
  world: BuiltWorld;
}

export interface OpenBotSession extends Replay {
  runs: MissionRun[];
  tap: TapSim;
  spec: GameSpec;
  world: BuiltWorld;
}

/** The kind of game, as telemetry groups it. */
export function telemetryKind(spec: GameSpec): SessionHeader["kind"] {
  if (spec.open) return (spec.blocks?.length ?? 0) > 0 ? "open_survival" : "open_city";
  return spec.meta.view;
}

/** A made-up but valid header for a bot session: the session id is derived from the seed, never random. */
export function botHeader(spec: GameSpec, seed: number, over: Partial<SessionHeader> = {}): SessionHeader {
  return {
    s: `bot${seed}`.padEnd(16, "0").slice(0, 24), g: "botsession", gv: 0, dev: "desktop", inp: "keyboard",
    kind: telemetryKind(spec), diff: spec.meta.difficulty ?? "standard", r: spec.open || spec.meta.render === "3d" ? "3d" : "2d",
    ...(spec.open ? { cam: spec.meta.camera ?? "overhead" } : {}), build: "bot", ...over,
  };
}

/**
 * Replay a tap's log on a fresh sim and record it. `frameMs` is one tick: a bot session
 * runs at exactly 60 frames a second of wall time. The session ends with the page hidden,
 * as a real one does.
 */
export function replay(spec: GameSpec, world: BuiltWorld, seed: number, tap: TapSim, header: SessionHeader, o: { autostart?: boolean; flushSeconds?: number; balance?: Record<string, number> } = {}): Replay {
  const sim = createSim({ spec, world, seed, ...(o.autostart ? { autostart: true } : {}), ...(o.balance ? { balance: o.balance } : {}) });
  const rec: Recorder = createRecorder({ spec, world, header });
  const batches: TelemetryBatch[] = [];
  const flush = Math.max(1, Math.round((o.flushSeconds ?? TELEMETRY_LIMITS.flushSeconds) * TICK_HZ));
  const frameMs = 1000 / TICK_HZ;
  let ticks = 0;
  const take = () => {
    for (let b = rec.take(); b; b = rec.take()) batches.push(b);
  };
  for (const op of tap.log) {
    if ("inject" in op) {
      sim.inject(op.inject);
      continue;
    }
    rec.input(op.input);
    sim.step(op.input);
    rec.frame(sim.state, sim.drainEvents(), frameMs);
    if (++ticks % flush === 0) take();
  }
  rec.signal({ t: "hidden" });
  take();
  return { batches, ticks, faithful: !tap.lost && fingerprint(sim) === fingerprint(tap.real) };
}

/**
 * What must match for the replay to be the bot's game: the clock, the mode, where the player
 * is and how far every quest got. Not the whole save: Sim.load leaves a stale `deathText`
 * behind after an experiment the bot rolled back (seen on top_lanternfox), which changes nothing in play.
 */
function fingerprint(sim: Sim): string {
  const s = sim.state;
  const me = s.entities.find((e) => e.id === s.player.entity);
  return JSON.stringify([s.tick, s.mode, s.areaId, me && [me.x, me.y], s.player.hp, s.stats, s.quests.map((q) => [q.id, q.state, q.stage, q.progress])]);
}

/** A regional game played start to finish by the playtest bot (as the playtest stage plays it), recorded. */
export function recordBotSession(spec: GameSpec, o: BotSessionOptions = {}): BotSession {
  const st = runStatic(spec, {});
  const game = st.spec;
  const seed = o.seed ?? game.meta.seed;
  const world = buildWorld(game, seed);
  const tap = new TapSim(createSim({ spec: game, world, seed }));
  const bot = new Bot(tap, game, { seed, skill: o.skill ?? "mid", maxSeconds: playCap(game, o.maxSeconds), hints: planHints({ static: st }), maxBossAttempts: 2 });
  const run = bot.run();
  const r = replay(game, world, seed, tap, botHeader(game, seed, o.header), { flushSeconds: o.flushSeconds });
  return { ...r, run, tap, spec: game, world };
}

/**
 * An open world's story missions played in order by the open-world bot, each from where
 * the one before ended (the first from its planned start), recorded as one session.
 * `missions` caps how many; `drill` fails each failable stage once on purpose and retries it.
 */
export function recordOpenBotSession(spec: GameSpec, o: BotSessionOptions & { missions?: number; drill?: boolean } = {}): OpenBotSession {
  const seed = o.seed ?? spec.meta.seed;
  const world = buildWorld(spec, seed);
  const order = runOrder(missionPlan(spec)).filter((m) => m.kind === "story" || m.kind === "finale").slice(0, o.missions ?? Infinity);
  const tap = new TapSim(createSim({ spec, world, seed, autostart: true }));
  const runs: MissionRun[] = [];
  const first = order[0];
  if (first) {
    const inj = startInjection(spec, first);
    const place = startPlacement(spec, world, first);
    if (place) {
      inj.area = place.area;
      inj.pos = place.pos;
    }
    tap.inject(inj);
    tap.drainEvents();
    for (const m of order) {
      const { run } = playMission(spec, world, seed, m, { ...(o.drill ? { drill: true, maxRetries: 2 } : {}) }, tap);
      runs.push(run);
      if (run.outcome !== "done" || tap.state.mode === "won") break;
    }
  }
  const r = replay(spec, world, seed, tap, botHeader(spec, seed, o.header), { autostart: true, flushSeconds: o.flushSeconds });
  return { ...r, runs, tap, spec, world };
}
