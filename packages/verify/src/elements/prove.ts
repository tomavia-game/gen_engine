/**
 * The sim proof of a custom behaviour (docs/ELEMENTS.md): layer it on an enemy
 * of a given archetype in a walled arena built on a fixture game, then
 *
 * 1. watch it for a while with the player standing still, and
 * 2. let the playtest bot hunt it on several seeds,
 *
 * and require that it never throws or gets disabled, leaves its first state,
 * does something the player can see, lands no hit without a telegraph, and is
 * killed by the bot on most seeds without the bot dying.
 *
 * Deterministic: fixed fixtures, fixed arena, seeded sims and bots. The proof
 * watches the sim from outside (events, live entities, and a hit observer that
 * never vetoes); it changes nothing in the sim.
 */
import { FAIR, Flag, NO_INPUT, type Behavior, type EnemyArchetype, type GameSpec, type InputFrame, type Sim, type SimEvent, type View } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { createSim } from "@gen/sim";
import { asciiWorld } from "@gen/sim/testing";
import { HIT_VETOES, type HitOpts } from "@gen/sim/combat/damage";
import type { Entity } from "@gen/sim/entity";
import { Bot } from "../dynamic/bot";

/** Enemy id of the host the behaviour is layered on. */
export const PROOF_HOST = "proof_host";
/** Enemy id a behaviour's minion reference must be filled with before the proof. */
export const PROOF_MINION = "proof_minion";
/** Health multiplier of the host over a normal enemy of its toughness. */
const HOST_HP = 5;

export interface ProofInput {
  behavior: Behavior;
  archetype: EnemyArchetype;
  view: View;
  /** Run the arena in the dark (behaviours that read light and dark). */
  dark?: boolean;
  /** Bot seeds; the bot must kill the host on more than half of them. Default 1, 2, 3. */
  seeds?: number[];
  /** Simulated seconds per bot hunt. Default 45. */
  huntSeconds?: number;
  /** Simulated seconds of the standing-still watch (half far from the host, half next to it). Default 16. */
  watchSeconds?: number;
}

export interface ProofReport {
  pass: boolean;
  /** Why it failed (empty when it passed). */
  reasons: string[];
  /** States the behaviour was seen in, in first-seen order. */
  states: string[];
  /** What the player could see it do: "tell", "say", "minion", "shield", "hide", "light", "sparks", "heal", "moves". */
  signals: string[];
  kills: number;
  hunts: number;
  /** Simulated seconds each hunt lasted. */
  seconds: number[];
  /** Hits on the player by the host, by kind, and those with no telegraph before them. */
  hits: Record<string, number>;
  unfair: number;
}

const SIDE_ARENA = `
  ##########################################
  #........................................#
  #........................................#
  #........................................#
  #........................................#
  #........................................#
  #........................................#
  #........................................#
  #........................................#
  #..P..............e......................#
  ##########################################`;

const TOP_ARENA = `
  ################################
  #..............................#
  #..............................#
  #..............................#
  #..............................#
  #..............................#
  #..P..............e............#
  #..............................#
  #..............................#
  #..............................#
  #..............................#
  #..............................#
  ################################`;

/** The fixture game with its logic stripped and the host and its minion added. */
export function proofSpec(input: Pick<ProofInput, "behavior" | "archetype" | "view" | "dark">): { spec: GameSpec; region: string } {
  const side = input.view === "side";
  const s = structuredClone(side ? FIXTURES.side_emberwake! : FIXTURES.top_lanternfox!);
  const region = side ? "pinewood" : "marsh_road";
  s.rules = [];
  s.quests = [];
  s.text.hints = [];
  s.text.intro = [];
  s.win = { kind: "flag", ref: "never", n: 0, text: "won" };
  s.behaviors = [structuredClone(input.behavior)];
  const base = { look: { tags: "proof" }, element: "none" as const, drops: [], aggression: 3 };
  s.enemies.push(
    { ...base, id: PROOF_HOST, name: "Proof Host", archetype: input.archetype, toughness: 3, speed: 3, power: 2, flying: input.archetype === "flyer", minion: PROOF_MINION, behavior: input.behavior.id },
    { ...base, id: PROOF_MINION, name: "Proof Minion", archetype: "chaser", toughness: 1, speed: 2, power: 1, flying: false, minion: "", behavior: "" },
  );
  const r = s.regions.find((x) => x.id === region)!;
  if (input.dark) r.lighting = "dark";
  return { spec: s, region };
}

type Log =
  | { k: "state"; t: number; st: string }
  | { k: "off"; t: number }
  | { k: "signal"; t: number; what: string }
  | { k: "tell"; t: number }
  | { k: "hit"; t: number; source: number; kind: string }
  | { k: "kill"; t: number; byPlayer: boolean }
  | { k: "died"; t: number };

/**
 * A Sim that records what the host does. The bot tries jumps and dodges on
 * saved copies and rolls them back; the record is rolled back with them.
 */
class Observed implements Sim {
  readonly log: Log[] = [];
  private marks = new Map<string, number>();
  private prev = { st: "", move: "", light: 0, hidden: false, shield: false, hp: 0, alive: false };
  readonly hostIds = new Set<number>();
  /** Hits on the player tried this tick, in order (most are absorbed by the player's hurt grace). */
  private attempts: { source: number; kind: string }[] = [];

  constructor(readonly inner: Sim) {}
  get spec() {
    return this.inner.spec;
  }
  get world() {
    return this.inner.world;
  }
  get state() {
    return this.inner.state;
  }
  solidAt(x: number, y: number) {
    return this.inner.solidAt(x, y);
  }
  inject(i: Parameters<Sim["inject"]>[0]) {
    this.inner.inject(i);
  }
  save(): string {
    const s = this.inner.save();
    this.marks.set(s, this.log.length);
    return s;
  }
  load(saved: string): void {
    this.inner.load(saved);
    const n = this.marks.get(saved);
    if (n !== undefined) this.log.length = n;
    this.prev = { st: "", move: "", light: 0, hidden: false, shield: false, hp: 0, alive: false };
    this.watch(false);
  }
  get tick(): number {
    return this.inner.state.tick;
  }

  host(): Entity | undefined {
    return (this.inner.state.entities as unknown as Entity[]).find((e) => e.kind === "enemy" && e.ref === PROOF_HOST && e.alive);
  }

  step(input: InputFrame): void {
    this.attempts.length = 0;
    this.inner.step(input);
    this.watch(true);
  }

  /** Record changes in the host since the last tick (`log` false only re-reads after a rollback). */
  private watch(log: boolean): void {
    const e = this.host();
    const t = this.tick;
    const p = this.prev;
    if (!e) {
      p.alive = false;
      return;
    }
    this.hostIds.add(e.id);
    const b = e.beh as { st: string; off: boolean; move: string } | null;
    const now = {
      st: b?.st ?? "", move: b?.move ?? "", light: e.light, hidden: (e.flags & Flag.Hidden) !== 0, shield: (e.flags & Flag.Shielded) !== 0, hp: e.hp, alive: true,
    };
    if (log) {
      if (b?.off) this.log.push({ k: "off", t });
      if (now.st && now.st !== p.st) this.log.push({ k: "state", t, st: now.st });
      if (p.alive) {
        if (now.move && now.move !== p.move) this.log.push({ k: "signal", t, what: `move:${now.move}` });
        if (now.light !== p.light) this.log.push({ k: "signal", t, what: "light" });
        if (now.hidden !== p.hidden) this.log.push({ k: "signal", t, what: "hide" });
        if (now.shield !== p.shield) this.log.push({ k: "signal", t, what: "shield" });
        if (now.hp > p.hp) this.log.push({ k: "signal", t, what: "heal" });
      }
    }
    this.prev = now;
  }

  drainEvents(): SimEvent[] {
    const ev = this.inner.drainEvents();
    const t = this.tick;
    const pid = this.inner.state.player.entity;
    for (const x of ev) {
      if (x.t === "tell" && this.hostIds.has(x.id)) {
        this.log.push({ k: "tell", t });
        if (x.pattern.startsWith("behavior")) this.log.push({ k: "signal", t, what: "tell" });
      } else if (x.t === "toast") this.log.push({ k: "signal", t, what: "say" });
      else if (x.t === "spawn" && x.ref === PROOF_MINION) this.log.push({ k: "signal", t, what: "minion" });
      else if (x.t === "attack" && x.kind === "sparks" && this.hostIds.has(x.id)) this.log.push({ k: "signal", t, what: "sparks" });
      else if (x.t === "hit" && x.killed && this.hostIds.has(x.target)) this.log.push({ k: "kill", t, byPlayer: x.source === pid || !this.hostIds.has(x.source) });
      else if (x.t === "death" && x.ref === PROOF_HOST && !this.log.some((l) => l.k === "kill")) this.log.push({ k: "kill", t, byPlayer: false });
      else if (x.t === "respawn") this.log.push({ k: "died", t });
      else if (x.t === "player_hurt") {
        // The hit that landed: the first one tried this tick (the player is untouchable right after).
        const a = this.attempts.shift();
        if (a) this.log.push({ k: "hit", t, source: a.source, kind: a.kind });
      }
    }
    return ev;
  }

  /** The hit observer: notes every hit tried on the player and never vetoes it. */
  readonly onHit = (g: unknown, target: Entity, o: HitOpts): boolean => {
    void g;
    if (target.kind === "player") this.attempts.push({ source: o.source, kind: o.kind ?? "melee" });
    return false;
  };
}

function arena(spec: GameSpec, region: string, view: View, seed: number): Observed {
  const world = asciiWorld({ id: "arena", region, view, map: view === "side" ? SIDE_ARENA : TOP_ARENA, legend: { e: { spawn: { kind: "enemy", ref: PROOF_HOST } } } });
  // The host has several times its usual health, so the fight lasts long enough for the
  // behaviour to play out (health thresholds, retreats, heals) instead of ending in two hits.
  return new Observed(createSim({ spec, world, seed, autostart: true, balance: { [`${PROOF_HOST}.hp`]: HOST_HP } }));
}

function observe<T>(sim: Observed, fn: () => T): T {
  HIT_VETOES.push(sim.onHit as (typeof HIT_VETOES)[number]);
  try {
    return fn();
  } finally {
    const i = HIT_VETOES.indexOf(sim.onHit as (typeof HIT_VETOES)[number]);
    if (i >= 0) HIT_VETOES.splice(i, 1);
  }
}

/** Run the proof. Never throws: a sim error is a failed proof. */
export function proveBehavior(input: ProofInput): ProofReport {
  const seeds = input.seeds ?? [1, 2, 3];
  const hunt = input.huntSeconds ?? 45;
  const { spec, region } = proofSpec(input);
  const reasons: string[] = [];
  const logs: { log: Log[]; hosts: Set<number> }[] = [];
  let kills = 0;
  const seconds: number[] = [];

  // 1. Standing still: what it does on its own.
  try {
    const sim = arena(spec, region, input.view, seeds[0] ?? 1);
    observe(sim, () => {
      const half = Math.round(((input.watchSeconds ?? 16) * 60) / 2);
      for (let i = 0; i < 2 * half && sim.state.mode === "playing"; i++) {
        const h = sim.host();
        // Halfway, stand a few tiles from the host: what it does up close.
        if (i === half && h) sim.inject({ pos: { x: h.x + (input.view === "side" ? -3 : 0), y: input.view === "side" ? sim.state.entities.find((e) => e.kind === "player")!.y : h.y + 3 } });
        sim.step(NO_INPUT);
        sim.drainEvents();
      }
    });
    logs.push({ log: sim.log, hosts: sim.hostIds });
  } catch (err) {
    reasons.push(`the sim threw while watching: ${String((err as Error).message).slice(0, 160)}`);
  }

  // 2. The bot hunts it.
  for (const seed of seeds) {
    try {
      const sim = arena(spec, region, input.view, seed);
      sim.drainEvents();
      const bot = new Bot(sim, spec, { seed, maxDodges: 60, maxTrials: 400, softlockSeconds: hunt });
      const host = sim.host();
      const task = { kind: "hunt" as const, area: "arena", refs: [PROOF_HOST], x: host?.x ?? 0, y: host?.y ?? 0, why: "prove the behaviour" };
      const t0 = sim.tick;
      observe(sim, () => bot.runUntil(() => !sim.host() || sim.log.some((l) => l.k === "died"), hunt, task));
      const killed = sim.log.find((l): l is Extract<Log, { k: "kill" }> => l.k === "kill");
      const died = sim.log.some((l) => l.k === "died" && (!killed || l.t <= killed.t));
      if (killed?.byPlayer && !died) kills++;
      seconds.push(Math.round((sim.tick - t0) / 6) / 10);
      logs.push({ log: sim.log, hosts: sim.hostIds });
    } catch (err) {
      reasons.push(`the sim threw on seed ${seed}: ${String((err as Error).message).slice(0, 160)}`);
    }
  }

  const all = logs.flatMap((l) => l.log);
  const states: string[] = [];
  for (const l of all) if (l.k === "state" && !states.includes(l.st)) states.push(l.st);
  const moves = new Set(all.flatMap((l) => (l.k === "signal" && l.what.startsWith("move:") ? [l.what] : [])));
  const signals = [...new Set(all.flatMap((l) => (l.k === "signal" && !l.what.startsWith("move:") ? [l.what] : [])))];
  if (moves.size >= 2) signals.push("moves");
  const hits: Record<string, number> = {};
  let unfair = 0;
  for (const { log, hosts } of logs) {
    for (const h of log) {
      if (h.k !== "hit" || !hosts.has(h.source)) continue;
      hits[h.kind] = (hits[h.kind] ?? 0) + 1;
      if (h.kind === "contact" || h.kind === "status") continue;
      // An attack must come after a telegraph of at least the fairness floor, started within the last few seconds.
      const told = log.some((l) => l.k === "tell" && l.t <= h.t - Math.floor(FAIR.minTell * 60) && l.t >= h.t - 8 * 60);
      if (!told) unfair++;
    }
  }

  if (all.some((l) => l.k === "off")) reasons.push("the sim disabled the behaviour (it threw, looped or named a missing state)");
  if (states.length < 2) reasons.push(`never left its first state "${states[0] ?? "?"}"`);
  if (!signals.length) reasons.push("did nothing the player can see");
  if (unfair) reasons.push(`${unfair} hit(s) on the player without a telegraph first`);
  if (kills * 2 <= seeds.length) reasons.push(`the bot killed it on ${kills} of ${seeds.length} seeds`);
  return { pass: !reasons.length, reasons, states, signals, kills, hunts: seeds.length, seconds, hits, unfair };
}
