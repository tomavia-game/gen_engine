/**
 * A playtest bot: plays a whole game through the public Sim interface (inputs
 * in, state and events out, `solidAt`, and `save`/`load` as a forward model for
 * testing jumps). It follows the live quest state (see brain.ts), navigates
 * with real physics (nav-top.ts, nav-side.ts), fights (combat.ts) and records
 * an honest PlaytestResult, including where and on what it got stuck.
 */
import {
  Button, Flag, MELEE_REACH, NO_INPUT, RANGED_RANGE, t5, type Area, type BuiltWorld, type EntityView, type GameSpec,
  type Injection, type InputFrame, type PlaytestResult, type Sim, type SimEvent,
} from "@gen/spec";
import { createSim } from "@gen/sim";
import { Brain, taskKey, type PlanHints } from "./brain";
import { Combat } from "./combat";
import { planDodge } from "./dodge";
import type { GateRef } from "./knowledge";
import { WorldKnowledge } from "./knowledge";
import { TopNav, type DoorCell } from "./nav-top";
import { SideNav } from "./nav-side";
import { BotRng, SKILLS, type Skill, type SkillLevel } from "./skill";
import type { Human, Moment } from "./human/human";
import type { Drive, RegionStats, Task, TracePoint } from "./types";

export interface BotOptions {
  seed: number;
  skill?: SkillLevel;
  /** Cap on simulated seconds. */
  maxSeconds?: number;
  /** Simulated seconds without progress before the run counts as a softlock. */
  softlockSeconds?: number;
  hints?: PlanHints;
  /** Record a position trace (every half second). */
  trace?: boolean;
  /** Cap on tested jumps (save/load trials) per run, to bound wall-clock time. */
  maxTrials?: number;
  /** Log a decision line every second of play (debugging). */
  debug?: boolean;
  /** Failed attempts at one boss before the bot gives up (outcome "lost"). */
  maxBossAttempts?: number;
  /** The player cannot be hurt (injection checks): fight without backing off. */
  fearless?: boolean;
  /** Cap on forward-model dodge plans per run (wall-clock bound); the heuristic planner takes over after. 0 disables them (invulnerable checks). */
  maxDodges?: number;
  /**
   * Fight like a person holding a gun (the open-world arsenal, where the wheel weapon is
   * the primary): keep a distance inside the gun's range and keep firing while a boss
   * telegraphs, instead of the melee rhythm of closing in during recoveries and backing
   * off after every hit. Off for regional games, whose bot is unchanged.
   */
  gunner?: boolean;
  /**
   * A person at the controls (human/human.ts): the bot's inputs pass through their hands and its
   * fighting uses what they have learned so far. Absent: the bot plays exactly as before.
   */
  human?: Human;
  /**
   * Sees every batch of events the bot takes as real (each tick's, and those of a trial it kept; never a discarded
   * trial's). For measurements that need more than the run's totals, such as who dealt the damage (human/split.ts).
   */
  onEvents?: (events: readonly SimEvent[]) => void;
  /**
   * Wall-clock end (performance.now()) of `run()`: past it the run stops as a "timeout" and `clockCut` is set. A
   * safety for callers with a deadline (the human stage); what it cuts is reported as not played, never judged.
   * Absent: the run is bounded by simulated time only, as before.
   */
  deadline?: number;
}

export interface PlaytestRun {
  result: PlaytestResult;
  regions: Record<string, RegionStats>;
  trace: TracePoint[];
  log: string[];
  /** Tested jumps (forward-model trials) used. */
  trials: number;
  /** Forward-model dodge plans made. */
  dodges: number;
  ms: number;
}

export interface Fight {
  start: number;
  hp0: number;
  dmg0: number;
  attempts: number;
  won: boolean;
  seconds: number;
  hpLostPct: number;
  /** Boss health left (percent) when the last lost attempt ended. */
  bossLeftPct?: number;
  /** The first attempt's length and the boss health it left, when it was lost. */
  firstSeconds?: number;
  firstLeftPct?: number;
}

/** Currency over a run (shop prices are checked against it, see playtest.ts `shopIssues` and human/shops.ts). */
export interface Wallet {
  currency: string;
  peak: number;
  /** All currency taken in so far (every rise of the count: drops, pickups, rewards), purchases not subtracted. */
  earned?: number;
  /**
   * In order: the peak (and what was earned) at each first region entry and first boss fight, and a `want` the
   * first time the plan needed a shop good (`id` the item, `held` what was in hand then, `price`, `npc`).
   */
  marks: WalletMark[];
}

export interface WalletMark {
  kind: "region" | "boss" | "want";
  id: string;
  peak: number;
  earned?: number;
  held?: number;
  price?: number;
  npc?: string;
  seconds?: number;
}

/** One wave of a waves region as the run met it (human/waves.ts judges them). */
export interface WaveStat {
  region: string;
  n: number;
  of: number;
  /** Enemies the wave brought. */
  size: number;
  /** Seconds the wave allows before the next one comes anyway. */
  limit: number;
  /** Seconds from the wave's start to its last enemy down (the limit when the next wave came first). */
  seconds: number;
  /** Health lost during the wave, percent of max health. */
  hpLostPct: number;
  falls: number;
  cleared: boolean;
  start: number;
  dmg0: number;
  deaths0: number;
}

export class Bot {
  readonly know: WorldKnowledge;
  readonly skill: Skill;
  readonly rng: BotRng;
  readonly brain: Brain;
  readonly combat: Combat;
  readonly side: boolean;
  readonly opts: Required<Omit<BotOptions, "hints" | "human" | "onEvents" | "deadline">> & { hints?: PlanHints; deadline?: number };
  /** `run()` stopped at `BotOptions.deadline` (wall clock), not on its own terms. */
  clockCut = false;
  readonly human: Human | null;
  private dangerT = -99;
  private danger = false;
  /**
   * With a person at the controls, what the driver of this body knows about the moment beyond nearby foes
   * (the open-world bot: a target to keep in sight counts as danger; at the wheel or against a clock the
   * person does not stop to read). Unused without a human.
   */
  situation: (() => { danger?: boolean; busy?: boolean }) | null = null;
  private guideText = "";
  private dialogueKey = "";
  private dialogueUntil = -1;
  private readonly placesSeen = new Set<string>();
  /** With a person at the controls: jumps they missed HUMAN_MISSES times in a row (nav-side.ts). */
  readonly tightJumps: { area: string; x: number; y: number }[] = [];

  /* live bookkeeping (only ever advanced by committed ticks) */
  readonly bossesDown = new Set<string>();
  readonly consumed = new Set<string>();
  readonly blockers = new Map<string, GateRef[]>();
  readonly failed = new Map<string, number>();
  readonly hostileShots = new Set<number>();
  readonly regions: Record<string, RegionStats> = {};
  readonly fights: Record<string, Fight> = {};
  readonly trace: TracePoint[] = [];
  readonly log: string[] = [];
  readonly regionsVisited: string[] = [];
  questsDone: string[] = [];
  /** Situations recorded when each quest stage began and each boss fight first started. */
  readonly stageStarts: { quest: string; stage: number; at: Injection; seconds: number }[] = [];
  readonly bossStarts: { ref: string; at: Injection; seconds: number }[] = [];
  /** The game's currency: the most held so far, and that peak at each first region entry and first boss fight, in order. */
  readonly wallet: Wallet = { currency: "", peak: 0, earned: 0, marks: [] };
  /** The count of currency at the last committed tick (for `wallet.earned`). */
  private purse = 0;
  /** Every wave met, in order. */
  readonly waves: WaveStat[] = [];
  private pendingStages: { quest: string; stage: number }[] = [];
  /** A task that overrides the brain (state injection tests, balance fights). */
  forced: Task | null = null;
  lastFights: Record<string, Fight> = {};

  area!: Area;
  nav: TopNav | SideNav | null = null;
  task: Task = { kind: "stuck", why: "start", note: "" };
  taskLabel = "";
  trials = 0;
  /** Forward-model dodge plans made. */
  dodges = 0;
  private nextDodge = 0;
  private giveUpT = -1e9;
  /** Set by the navigator when the last route failed, for stuck reports. */
  navNote = "";

  private readonly onEvents: BotOptions["onEvents"];
  private prevButtons = 0;
  private trialDepth = 0;
  private trialEvents: SimEvent[] = [];
  private meCache: EntityView | null = null;
  private meTick = -1;
  private lastAcc = { tick: 0, dmg: 0, deaths: 0 };
  private dirty = true;
  private taskT = -999;
  private progressT = 0;
  /** Sum of the active quests' progress counters at the last tick (timers count up while defending). */
  private counted = 0;
  private best = { key: "", d: Infinity };
  private stuckSince = -1;
  private unreachableSince = -1;
  private pressT = new Map<number, number>();
  private doorCache: { area: string; cells: Map<number, DoorCell>; list: number[] } | null = null;

  constructor(readonly sim: Sim, readonly spec: GameSpec, opts: BotOptions) {
    this.opts = {
      seed: opts.seed, skill: opts.skill ?? "mid", maxSeconds: opts.maxSeconds ?? 1800, softlockSeconds: opts.softlockSeconds ?? 90,
      trace: opts.trace ?? false, maxTrials: opts.maxTrials ?? 6000, hints: opts.hints, debug: opts.debug ?? false, maxBossAttempts: opts.maxBossAttempts ?? 6, maxDodges: opts.maxDodges ?? 1500, fearless: opts.fearless ?? false, gunner: opts.gunner ?? false,
      ...(opts.deadline !== undefined ? { deadline: opts.deadline } : {}),
    };
    this.know = new WorldKnowledge(spec, sim.world);
    this.wallet.currency = spec.progression.currency || spec.items.find((i) => i.kind === "currency")?.id || "";
    this.human = opts.human ?? null;
    this.onEvents = opts.onEvents;
    // With a person at the controls their hands set the press rate and the slips (human.filter), and
    // what they have learned sets the dodging (combat.ts, dodge.ts): the skill row keeps only its temperament.
    this.skill = this.human ? { ...SKILLS[this.opts.skill], attackGap: 0, fumble: 0, slip: 0 } : SKILLS[this.opts.skill];
    this.rng = new BotRng(opts.seed * 7919 + this.opts.skill.length);
    this.side = spec.meta.view === "side";
    this.brain = new Brain(spec, this, opts.hints ?? { flags: new Set(), steps: [] });
    this.combat = new Combat(this);
    this.lastAcc = { tick: sim.state.tick, dmg: sim.state.stats.damageTaken, deaths: sim.state.stats.deaths };
  }

  /* -------------------------------------------------------------- queries */

  get state() {
    return this.sim.state;
  }
  get tick(): number {
    return this.sim.state.tick;
  }
  me(): EntityView {
    const st = this.sim.state;
    if (this.meTick !== st.tick || !this.meCache) {
      this.meCache = st.entities.find((e) => e.id === st.player.entity) ?? this.meCache!;
      this.meTick = st.tick;
    }
    return this.meCache;
  }
  hasAbility(a: string): boolean {
    return this.sim.state.player.abilities.includes(a);
  }
  hasSecondary(): boolean {
    const id = this.sim.state.player.weapons.secondary;
    return !!id && this.spec.weapons.some((w) => w.id === id);
  }
  /** Is the primary weapon a gun (ranged shots on the attack button)? */
  primaryRanged(): boolean {
    const w = this.spec.weapons.find((x) => x.id === this.sim.state.player.weapons.primary);
    return !!w && w.kind.startsWith("ranged");
  }
  meleeReach(): number {
    const w = this.spec.weapons.find((x) => x.id === this.sim.state.player.weapons.primary);
    if (!w) return 1;
    if (w.kind.startsWith("melee")) return t5(MELEE_REACH, w.range);
    return t5(RANGED_RANGE, w.range) * 0.8;
  }
  shotRange(): number {
    const w = this.spec.weapons.find((x) => x.id === this.sim.state.player.weapons.secondary);
    return w ? t5(RANGED_RANGE, w.range) * 0.85 : 0;
  }
  /** Can the player hurt enemies at all (a damaging weapon equipped, stomp or ground pound)? */
  canFight(): boolean {
    const w = this.sim.state.player.weapons;
    for (const id of [w.primary, w.secondary, w.special]) {
      const def = id ? this.spec.weapons.find((x) => x.id === id) : undefined;
      if (def && def.kind !== "none" && def.kind !== "heal_pulse") return true;
    }
    return this.side && (this.hasAbility("stomp") || this.hasAbility("ground_pound"));
  }
  canPassGate(g: GateRef): boolean {
    return this.brain.gateOpen(g);
  }

  /** Door spawns of the current area by covered cell. */
  doorCells(): Map<number, DoorCell> {
    return this.doorInfo().cells;
  }
  private doorInfo(): { cells: Map<number, DoorCell>; list: number[] } {
    const a = this.area;
    if (this.doorCache?.area === a.id) return this.doorCache;
    const cells = new Map<number, DoorCell>();
    const list: number[] = [];
    for (const s of a.spawns) {
      if (s.kind !== "object" || this.know.typeOf(s) !== "door") continue;
      const w = s.props?.w ?? 1;
      const h = s.props?.h ?? (this.side ? 3 : 1);
      const y0 = this.side ? s.y - h : s.y - h / 2;
      const gate = this.know.gateOf(s);
      for (let y = Math.floor(y0 + 0.01); y <= Math.floor(y0 + h - 0.01); y++)
        for (let x = Math.floor(s.x - w / 2 + 0.01); x <= Math.floor(s.x + w / 2 - 0.01); x++) {
          if (x < 0 || y < 0 || x >= a.w || y >= a.h) continue;
          cells.set(y * a.w + x, { gate, ref: s.ref, room: s.room ?? "" });
          list.push(y * a.w + x);
        }
    }
    for (let i = 0; i < a.tiles.length; i++) if (a.tiles[i] === 7) list.push(i);
    this.doorCache = { area: a.id, cells, list };
    return this.doorCache;
  }
  /** Changes whenever a door opens or closes, a wall breaks or a block moves. */
  doorSignature(): string {
    const info = this.doorInfo();
    let s = "";
    for (const c of info.list) s += this.sim.solidAt((c % this.area.w) + 0.5, Math.floor(c / this.area.w) + 0.5) ? "1" : "0";
    for (const e of this.sim.state.entities) if (e.variant === "push_block") s += `|${Math.floor(e.x)},${Math.floor(e.y)}`;
    return s;
  }

  gateSignature(): string {
    let s = "";
    let last: GateRef | undefined;
    for (const d of this.doorCells().values()) {
      if (!d.gate || d.gate === last) continue;
      last = d.gate;
      s += this.canPassGate(d.gate) ? "o" : "x";
    }
    return s;
  }

  /** The navigator's latest verdict on what gates stand in the way of the current task (empty: none). */
  reportBlockers(gates: GateRef[]): void {
    const k = taskKey(this.task);
    const prev = this.blockers.get(k);
    if (!gates.length) {
      if (prev) this.blockers.delete(k);
      return;
    }
    const same = prev && prev.length === gates.length && prev.every((p, i) => p.kind === gates[i]!.kind && p.ref === gates[i]!.ref);
    if (!same) {
      this.blockers.set(k, gates);
      this.dirty = true;
    }
  }

  say(msg: string): void {
    if (this.log.length < 400) this.log.push(`[${(this.tick / 60).toFixed(1)}s ${this.sim.state.areaId}] ${msg}`);
  }

  /* ------------------------------------------------------------- stepping */

  /** Advance the sim one tick with this input. Presses are edges: a held button presses once. */
  step(input: InputFrame): void {
    const h = this.human;
    if (h && this.trialDepth === 0 && this.sim.state.mode === "playing") {
      const sent = h.filter(input, this.moment());
      this.sim.step(sent);
      this.prevButtons = input.buttons;
      this.process(this.sim.drainEvents());
      this.account();
      return;
    }
    this.sim.step(input);
    this.prevButtons = input.buttons;
    const ev = this.sim.drainEvents();
    if (this.trialDepth > 0) {
      for (const e of ev) this.trialEvents.push(e);
    } else {
      this.process(ev);
      this.account();
    }
  }

  /** What the person's hands need to know about this tick. */
  private moment(): Moment {
    const st = this.sim.state;
    const me = this.me();
    if (st.tick - this.dangerT >= 6) {
      this.dangerT = st.tick;
      this.danger = !!st.boss || st.entities.some((e) => (e.kind === "enemy" || e.kind === "boss" || e.kind === "projectile") && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && !(e.flags & Flag.Hidden) && Math.abs(e.x - me.x) < 7 && Math.abs(e.y - me.y) < 5);
    }
    const s = this.situation?.();
    // No foe near and none targeted: an attack press is work (a rock, a tree, a crate), not a fight.
    const work = !this.danger && !this.combat.target;
    return { hpFrac: st.player.hp / Math.max(1, st.player.maxHp), danger: this.danger || !!s?.danger, steady: (!this.side || (me.flags & Flag.Grounded) !== 0) && !s?.busy, work };
  }

  /** Buttons to hold for a press this tick: a button held last tick is released first. */
  press(buttons: number): number {
    return buttons & ~this.prevButtons;
  }
  get held(): number {
    return this.prevButtons;
  }

  /**
   * Run `fn` on the live sim as an experiment. If it returns true the result is
   * kept (its events are processed); otherwise the sim is restored exactly.
   */
  trial(fn: () => boolean, count = true, savedState?: string): boolean {
    if (count) this.trials++;
    const saved = savedState ?? this.sim.save();
    const prevButtons = this.prevButtons;
    const rng = this.rng.state;
    this.trialDepth++;
    this.trialEvents = [];
    let ok = false;
    try {
      ok = fn();
    } finally {
      this.trialDepth--;
    }
    if (ok) {
      const ev = this.trialEvents;
      this.trialEvents = [];
      this.process(ev);
      this.account();
    } else {
      this.sim.load(saved);
      this.prevButtons = prevButtons;
      this.rng.state = rng;
      this.trialEvents = [];
      this.meCache = null;
    }
    return ok;
  }

  get trialsLeft(): number {
    return this.opts.maxTrials - this.trials;
  }

  private process(events: SimEvent[]): void {
    this.onEvents?.(events);
    const me = this.meCache;
    for (const e of events) {
      switch (e.t) {
        case "shoot": {
          const p = this.me();
          const py = this.side ? p.y - p.h / 2 : p.y;
          if (Math.hypot(e.x - p.x, e.y - py) > 1.3) this.hostileShots.add(e.id);
          break;
        }
        case "boss":
          if (e.state === "intro") {
            this.dirty = true;
            if (!this.bossStarts.some((b) => b.ref === e.ref)) {
              // A boss the world held back until the last wave (#68): a snapshot carries no wave memory, so a fight
              // recreated from it (auto-balance, the human stage, the boss re-check) would run every wave again
              // first. The sim's bossPhase injection of a held boss marks the waves done and brings it in.
              const held = this.sim.world.areas[this.sim.state.areaId]?.spawns.some((sp) => sp.kind === "boss" && sp.ref === e.ref && sp.dormant);
              this.bossStarts.push({ ref: e.ref, at: { ...this.snapshot(), ...(held ? { bossPhase: { ref: e.ref, phase: 0 } } : {}) }, seconds: this.tick / 60 });
              this.wallet.marks.push({ kind: "boss", id: e.ref, peak: this.wallet.peak, earned: this.wallet.earned });
            }
            const f = (this.fights[e.ref] ??= { start: this.tick, hp0: 0, dmg0: 0, attempts: 0, won: false, seconds: 0, hpLostPct: 0 });
            f.start = this.tick;
            f.dmg0 = this.sim.state.stats.damageTaken;
            f.hp0 = this.sim.state.player.maxHp;
            f.attempts++;
            this.human?.fighting(e.ref, `${e.ref}:${this.opts.seed}:${f.attempts}`);
            this.say(`boss ${e.ref} fight starts (attempt ${f.attempts})`);
          } else if (e.state === "defeated") {
            this.bossesDown.add(e.ref);
            const f = this.fights[e.ref];
            if (f) {
              f.won = true;
              f.seconds = (this.tick - f.start) / 60;
              f.hpLostPct = (100 * (this.sim.state.stats.damageTaken - f.dmg0)) / Math.max(1, f.hp0);
            }
            this.say(`boss ${e.ref} defeated`);
            this.progress();
          } else if (e.state === "phase") this.progress();
          break;
        case "wave": {
          const st = this.sim.state;
          const region = this.know.regionOf(st.areaId);
          const close = (w: WaveStat, cleared: boolean) => {
            w.cleared = cleared;
            w.seconds = cleared ? (this.tick - w.start) / 60 : w.limit;
            w.hpLostPct = (100 * (st.stats.damageTaken - w.dmg0)) / Math.max(1, st.player.maxHp);
            w.falls = st.stats.deaths - w.deaths0;
          };
          if (e.state === "start") {
            // A wave still open when the next one comes was not cleared in its time.
            for (const w of this.waves) if (w.region === region && w.start >= 0 && !w.cleared && w.seconds < 0) close(w, false);
            const limit = this.spec.regions.find((x) => x.id === region)?.waves?.seconds ?? 0;
            // The wave's own enemies: the generator lists them as "w<n>_" spawns; without a list, what is on the field now.
            const listed = this.sim.world.areas[st.areaId]?.spawns.filter((sp) => sp.kind === "enemy" && sp.uid.startsWith(`w${e.n}_`)).length ?? 0;
            this.waves.push({ region, n: e.n, of: e.of, size: listed || (st.wave?.remaining ?? 0), limit, seconds: -1, hpLostPct: 0, falls: 0, cleared: false, start: this.tick, dmg0: st.stats.damageTaken, deaths0: st.stats.deaths });
          } else if (e.state === "cleared") {
            const w = this.waves.find((x) => x.region === region && x.n === e.n && x.seconds < 0);
            if (w) close(w, true);
          }
          break;
        }
        case "player_hurt":
          if (this.opts.debug) {
            const p = this.me();
            let near = "";
            let nd = 4;
            for (const x of this.sim.state.entities) {
              if (x.id === p.id || x.kind === "object" || x.kind === "npc" || x.kind === "pickup") continue;
              const d = Math.hypot(x.x - p.x, x.y - p.y);
              if (d < nd) {
                nd = d;
                near = `${x.kind}:${x.ref}:${x.variant}:${x.anim}`;
              }
            }
            this.log.push(`  hurt ${e.dmg} at t=${this.tick} [${this.combat.note}] by ${near || "?"} tells=${this.sim.state.entities.filter((x) => x.telegraphs.length).map((x) => x.telegraphs.map((t) => `${t.shape}@${t.x.toFixed(1)},${t.y.toFixed(1)} r${t.r.toFixed(1)} w${t.w.toFixed(1)} t${t.t.toFixed(2)}`).join(";")).join("|")}`);
          }
          break;
        case "quest":
          if (e.state !== "done") {
            const q = this.sim.state.quests.find((x) => x.id === e.quest);
            // Recorded once back in play, so a dialogue's remaining gifts are part of the situation.
            if (q) this.pendingStages.push({ quest: e.quest, stage: q.stage });
          }
          this.say(`quest ${e.quest} ${e.state}: ${e.text}`);
          if (e.state === "done" && !this.questsDone.includes(e.quest)) this.questsDone.push(e.quest);
          this.progress();
          break;
        case "area":
          this.say(`area ${e.from} -> ${e.to}`);
          this.progress();
          break;
        case "pickup":
        case "ability":
        case "upgrade":
        case "levelup":
          this.progress();
          break;
        case "object":
          if (e.state === "open" || e.state === "use" || e.state === "on" || e.state === "break") this.dirty = true;
          if (e.state === "open" || e.state === "use" || e.state === "break") this.progress();
          break;
        case "death":
          if (e.kind === "player") this.say(`player died`);
          else if (e.kind === "enemy") this.dirty = true;
          break;
        case "dialogue":
          if (e.state === "close") this.dirty = true;
          break;
        default:
          break;
      }
    }
    void me;
  }

  /** The first time the plan goes to a shop for a good: what was in hand and earned by then (human/shops.ts). */
  private noteWant(): void {
    const need = this.brain.shopNeed;
    const w = this.wallet;
    if (!need || !w.currency || w.marks.some((m) => m.kind === "want" && m.id === need.item)) return;
    w.marks.push({ kind: "want", id: need.item, npc: need.npc, price: need.price, peak: w.peak, earned: w.earned, held: this.sim.state.player.inventory[w.currency] ?? 0, seconds: this.tick / 60 });
  }

  private progress(): void {
    this.progressT = this.tick;
    this.dirty = true;
  }

  /** Attribute time, damage and deaths since the last committed tick to the current region. */
  private account(): void {
    const st = this.sim.state;
    const region = this.know.regionOf(st.areaId);
    const r = (this.regions[region] ??= { seconds: 0, damage: 0, deaths: 0, maxHp: st.player.maxHp, entered: 0 });
    const w = this.wallet;
    if (w.currency) {
      const now = st.player.inventory[w.currency] ?? 0;
      w.peak = Math.max(w.peak, now);
      if (now > this.purse) w.earned = (w.earned ?? 0) + now - this.purse;
      this.purse = now;
    }
    if (!this.regionsVisited.includes(region)) {
      this.regionsVisited.push(region);
      r.entered++;
      w.marks.push({ kind: "region", id: region, peak: w.peak, earned: w.earned });
    }
    const dt = st.tick - this.lastAcc.tick;
    if (st.mode === "playing" || st.mode === "dead" || st.mode === "transition") r.seconds += dt / 60;
    r.damage += st.stats.damageTaken - this.lastAcc.dmg;
    const deaths = st.stats.deaths - this.lastAcc.deaths;
    if (deaths > 0) {
      r.deaths += deaths;
      for (const f of Object.values(this.fights)) {
        if (f.won || !st.boss || st.boss.ref !== Object.keys(this.fights).find((k) => this.fights[k] === f)) continue;
        f.hpLostPct = 100;
        f.seconds = (st.tick - f.start) / 60;
        f.bossLeftPct = (100 * st.boss.hp) / Math.max(1, st.boss.maxHp);
        if (f.attempts === 1) {
          f.firstSeconds = f.seconds;
          f.firstLeftPct = f.bossLeftPct;
        }
      }
    }
    r.maxHp = Math.max(r.maxHp, st.player.maxHp);
    if (this.pendingStages.length && st.mode === "playing") {
      for (const p of this.pendingStages) this.stageStarts.push({ ...p, at: this.snapshot(), seconds: st.tick / 60 });
      this.pendingStages.length = 0;
    }
    this.lastAcc = { tick: st.tick, dmg: st.stats.damageTaken, deaths: st.stats.deaths };
    if (this.opts.trace && st.tick % 30 === 0 && st.mode === "playing") {
      const p = this.me();
      this.trace.push({ t: st.tick / 60, area: st.areaId, x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, hp: st.player.hp, task: this.task.kind === "stuck" ? "stuck" : `${this.task.kind} ${this.task.why}` });
    }
  }

  /* ----------------------------------------------------------------- run */

  /** The live situation as an Injection, to recreate it in a fresh sim (state injection tests, balance). */
  snapshot(): Injection {
    const st = this.sim.state;
    const p = this.me();
    const quests: Record<string, number> = {};
    for (const q of st.quests) if (q.state !== "inactive") quests[q.id] = q.state === "done" ? -1 : q.stage;
    return {
      area: st.areaId, pos: { x: p.x, y: p.y }, items: { ...st.player.inventory }, abilities: [...st.player.abilities],
      flags: { ...st.flags }, vars: { ...st.vars }, quests,
    };
  }

  /**
   * Run until `done` holds, the game ends, or `maxSeconds` of simulated time
   * pass. With `task` the bot pursues that instead of the quest state.
   */
  runUntil(done: () => boolean, maxSeconds: number, task?: Task): { ok: boolean; reason: string } {
    this.forced = task ?? null;
    this.dirty = true;
    const end = this.tick + maxSeconds * 60;
    this.progressT = this.tick;
    while (this.tick < end) {
      if (done()) return { ok: true, reason: "" };
      const m = this.sim.state.mode;
      if (m === "won" || m === "lost") return { ok: done(), reason: `game ${m}` };
      const t = this.tick;
      const why = this.decideAndStep();
      if (why) return { ok: done(), reason: why };
      // Never spin without time passing.
      if (this.tick === t) this.step(NO_INPUT);
    }
    return { ok: done(), reason: "time" };
  }

  /** Play until won, lost, stuck or out of time. */
  run(): PlaytestRun {
    const t0 = performance.now();
    let outcome: PlaytestResult["outcome"] = "timeout";
    let error: string | undefined;
    let stuck: PlaytestResult["stuck"];
    try {
      for (;;) {
        const st = this.sim.state;
        if (st.mode === "won") {
          outcome = "won";
          break;
        }
        if (st.mode === "lost") {
          outcome = "lost";
          break;
        }
        if (st.tick / 60 >= this.opts.maxSeconds) {
          outcome = "timeout";
          stuck = this.stuckInfo("time limit reached");
          break;
        }
        if (this.opts.deadline !== undefined && st.tick % 60 === 0 && performance.now() > this.opts.deadline) {
          outcome = "timeout";
          this.clockCut = true;
          stuck = this.stuckInfo("the verification clock ran out");
          break;
        }
        if ((this.tick - this.progressT) / 60 > this.opts.softlockSeconds) {
          outcome = "softlock";
          stuck = this.stuckInfo(`no progress for ${this.opts.softlockSeconds}s`);
          break;
        }
        const lostFight = Object.entries(this.fights).find(([, f]) => !f.won && f.attempts > this.opts.maxBossAttempts);
        if (lostFight) {
          outcome = "lost";
          stuck = this.stuckInfo(`gave up on boss ${lostFight[0]} after ${lostFight[1].attempts - 1} failed attempts`);
          break;
        }
        const before = this.tick;
        const giveUp = this.decideAndStep();
        if (!giveUp && this.tick === before) this.step(NO_INPUT);
        if (giveUp) {
          outcome = "softlock";
          stuck = this.stuckInfo(giveUp);
          break;
        }
      }
    } catch (err) {
      outcome = "error";
      error = err instanceof Error ? `${err.message}\n${(err.stack ?? "").split("\n").slice(1, 4).join("\n")}` : String(err);
      stuck = this.stuckInfo("bot error");
    }
    const st = this.sim.state;
    const bossFights: PlaytestResult["bossFights"] = {};
    for (const [ref, f] of Object.entries(this.fights)) bossFights[ref] = { won: f.won, seconds: round1(f.seconds || (this.tick - f.start) / 60), hpLostPct: round1(f.hpLostPct), attempts: f.attempts };
    this.lastFights = this.fights;
    const result: PlaytestResult = {
      seed: this.opts.seed,
      skill: this.opts.skill,
      outcome,
      seconds: round1(st.tick / 60),
      deaths: st.stats.deaths,
      kills: st.stats.kills,
      damageTaken: Math.round(st.stats.damageTaken),
      questsDone: [...new Set([...this.questsDone, ...st.quests.filter((q) => q.state === "done").map((q) => q.id)])],
      regionsVisited: [...this.regionsVisited],
      bossFights,
    };
    if (stuck && outcome !== "won") result.stuck = stuck;
    if (error) result.error = error;
    return { result, regions: this.regions, trace: this.trace, log: this.log, trials: this.trials, dodges: this.dodges, ms: performance.now() - t0 };
  }

  private stuckInfo(note: string): NonNullable<PlaytestResult["stuck"]> {
    const p = this.me();
    const t = this.task;
    const objective = t.kind === "stuck" ? `${this.taskLabel}: ${t.why}` : `${this.taskLabel}: ${t.why}`;
    // The navigator's last complaint only matters when the bot was stuck travelling.
    const extra = t.kind === "stuck" ? t.note : /^no progress|^time limit/.test(note) ? this.navNote : "";
    return { area: this.sim.state.areaId, x: round1(p.x), y: round1(p.y), objective, note: extra ? `${note}; ${extra}` : note };
  }

  /** One decision and at least one tick. Returns a reason when the bot gives up. */
  decideAndStep(): string | null {
    const st = this.sim.state;
    switch (st.mode) {
      case "title":
      case "intro":
        this.step({ ...NO_INPUT, ui: { type: "start" } });
        return null;
      case "dialogue": {
        const d = st.dialogue;
        if (this.human && d) {
          // A person reads the line before they answer or go on.
          const key = `${d.id}:${d.text}`;
          if (key !== this.dialogueKey) {
            this.dialogueKey = key;
            const secs = this.human.readFor(d.text) + (d.choices.length ? this.human.readFor(d.choices.map((c) => c.text).join(" ")) : 0);
            this.human.tally.readSeconds += secs;
            this.dialogueUntil = st.tick + Math.round(secs * 60);
          }
          if (st.tick < this.dialogueUntil) {
            this.step(NO_INPUT);
            return null;
          }
        }
        if (d && d.choices.length) {
          const i = this.brain.choose(d.id, d.choices);
          this.step({ ...NO_INPUT, ui: { type: "dialogue_choice", index: i } });
        } else this.step({ ...NO_INPUT, ui: { type: "dialogue_advance" } });
        return null;
      }
      case "levelup":
        this.step({ ...NO_INPUT, ui: { type: "pick_upgrade", index: 0 } });
        return null;
      case "shop": {
        const want = this.brain.wantBuy;
        const offer = st.shop?.items.find((i) => i.item === want);
        if (want && offer?.affordable) {
          this.brain.wantBuy = "";
          this.step({ ...NO_INPUT, ui: { type: "shop_buy", item: want } });
        } else this.step({ ...NO_INPUT, ui: { type: "close" } });
        return null;
      }
      case "dead":
        this.step({ ...NO_INPUT, ui: { type: "respawn" } });
        return null;
      case "playing":
        return this.play();
      default:
        this.step(NO_INPUT);
        return null;
    }
  }

  /** Bring the area and local navigation up to date with the sim (for drivers other than this bot's own loop). */
  syncArea(): void {
    const st = this.sim.state;
    if (!this.area || this.area.id !== st.areaId || !this.nav) this.enterArea();
  }

  private enterArea(): void {
    this.area = this.know.area(this.sim.state.areaId);
    this.doorCache = null;
    this.nav = this.side ? new SideNav(this) : new TopNav(this);
    this.hostileShots.clear();
    this.dirty = true;
    if (this.human) {
      if (this.placesSeen.has(this.area.id)) this.human.knownPlace();
      else {
        this.placesSeen.add(this.area.id);
        this.human.newPlace();
      }
    }
  }

  /** Mark spawns of the current area the bot can see are used up. */
  private observe(): void {
    const st = this.sim.state;
    const a = this.area;
    for (const s of a.spawns) {
      const key = `${a.id}:${s.uid}`;
      if (this.consumed.has(key)) continue;
      if (s.kind === "pickup") {
        if (!st.entities.some((e) => e.kind === "pickup" && e.ref === s.ref && Math.abs(e.x - s.x) < 1.5 && Math.abs(e.y - s.y) < 1.5)) this.consumed.add(key);
      } else if (s.kind === "object") {
        const e = st.entities.find((x) => x.kind === "object" && x.ref === s.ref);
        const type = this.know.typeOf(s);
        if ((type === "chest" && e?.anim === "open") || (type === "altar" && e?.anim === "on")) this.consumed.add(key);
        if (type === "pickup" && !st.entities.some((x) => x.kind === "pickup" && Math.abs(x.x - s.x) < 1.5 && Math.abs(x.y - s.y) < 1.5)) this.consumed.add(key);
      }
    }
  }

  private play(): string | null {
    const st = this.sim.state;
    if (!this.area || this.area.id !== st.areaId || !this.nav) this.enterArea();
    if ((st.tick & 7) === 0) this.observe();
    if (this.human && (st.tick & 15) === 0) {
      // A new instruction on the HUD is read before it is followed.
      const g = st.guide;
      const text = g ? `${g.instruction} ${g.reason ?? ""} ${g.how ?? ""}`.trim() : "";
      if (text && text !== this.guideText) {
        this.guideText = text;
        this.human.pause(this.human.readGuide(g!.instruction, g!.reason ?? "", g!.how ?? ""));
      }
    }
    if (this.dirty || st.tick - this.taskT > 30) {
      const prevKey = taskKey(this.task);
      const n = this.forced ? { task: this.forced, label: "forced" } : this.brain.next();
      if (!this.forced) this.noteWant();
      this.task = n.task;
      this.taskLabel = n.label;
      this.dirty = false;
      this.taskT = st.tick;
      const k = taskKey(this.task);
      if (k !== prevKey) {
        this.say(`task ${this.task.kind}: ${this.task.why}${this.task.kind === "stuck" ? ` (${this.task.note})` : ""}`);
        this.best = { key: k, d: Infinity };
      }
    }
    const task = this.task;
    if (task.kind === "stuck") {
      if (this.stuckSince < 0) this.stuckSince = st.tick;
      // Still fight and wait a little: something may change (a door, a drop).
      if (st.tick - this.stuckSince > 5 * 60) return task.note || task.why;
      this.fightOrIdle();
      return null;
    }
    this.stuckSince = -1;
    const target = this.resolve(task);
    if (!target) {
      this.fightOrIdle();
      return null;
    }
    // Progress on a timed objective (defend, survive): its counter going up, while the bot holds its ground.
    let counted = 0;
    for (const q of st.quests) if (q.state === "active") counted += q.progress;
    if (counted > this.counted) this.progressT = st.tick;
    this.counted = counted;
    // Progress by getting closer to the target.
    const me = this.me();
    const d = target.area === st.areaId ? Math.hypot(me.x - target.x, me.y - target.y) : Infinity;
    const key = `${taskKey(task)}@${target.area}:${Math.round(target.x)},${Math.round(target.y)}`;
    if (this.best.key !== key) this.best = { key, d };
    else if (d < this.best.d - 1.5) {
      this.best.d = d;
      this.progressT = Math.max(this.progressT, st.tick - 1);
      this.progressT = st.tick;
    }
    if (this.opts.debug && st.tick % 60 === 0) {
      const tg = this.combat.target;
      this.log.push(`  dbg t=${(st.tick / 60).toFixed(0)} me=${me.x.toFixed(1)},${me.y.toFixed(1)} target=${target.area}:${target.x.toFixed(1)},${target.y.toFixed(1)} r=${target.r} foe=${tg ? `${tg.ref}@${tg.x.toFixed(1)},${tg.y.toFixed(1)} hp${tg.hp}` : "-"} nav=${this.nav?.lastNote ?? ""}`);
    }
    // Defending a target (a defend stage's hold): fight only what comes near it, never chase across the room,
    // or the attackers wear the target down while the bot is away (#69: the mid bot lost the pumpkin 7 s in).
    // This also covers a target whose fall loses the game (#199, an edit's guard rule): two streams wrote the
    // same hold on the same day, and the wider one (every defend stage of a regional game) is the one kept.
    const guard = this.guardRect(task);
    // Sealed into a room: the way on opens only when its enemies are dead.
    const sealed = !guard && this.sealedIn();
    const clearing = sealed || (this.nav instanceof SideNav && this.nav.clearFirst >= st.tick);
    // Long without getting closer to this target: try another way to the same end.
    if (this.tick - this.progressT > 25 * 60 && this.tick - this.giveUpT > 25 * 60) {
      this.giveUpT = this.tick;
      this.failed.set(taskKey(task), this.tick);
      this.dirty = true;
      this.say(`no headway on ${task.kind} ${task.why}; trying another way`);
    }
    // Sealed in a room: its own foes first (the doors open only when they are down), not a boss beyond the walls.
    const bossHere = task.kind === "boss" && (!sealed || st.entities.some((e) => e.kind === "boss" && e.ref === task.ref && Math.hypot(e.x - me.x, e.y - me.y) < 12));
    const fight = this.combat.update(target, {
      boss: bossHere ? task.ref : undefined,
      huntRefs: task.kind === "hunt" ? task.refs : undefined,
      holdGround: false,
      engageR: guard ? GUARD_REACH * 2 : sealed ? 60 : clearing ? 7 : undefined,
      within: guard ?? (sealed ? this.area.rooms.find((x) => x.id === st.roomId)?.rect : undefined),
    });
    // A noticed threat: test a few short dodges on the forward model and play the best.
    if (fight.threat > 0 && fight.residual > 0 && this.dodges < this.opts.maxDodges && st.tick >= this.nextDodge) {
      if (planDodge(this, fight)) return null;
      this.nextDodge = st.tick + 8;
    }
    if (fight.engaged && (fight.dodging || (fight.dist < (clearing ? 7 : 3.2) && !fight.detour))) {
      this.unreachableSince = -1;
      this.stepFight(fight);
      return null;
    }
    // Sealed in with no foe in sight: one is still in the room but not showing itself (a mimic, an
    // ambusher, something asleep). Walk up to it, as a player looking for what keeps the doors shut would.
    if (sealed && !fight.engaged && !guard) {
      const r = this.area.rooms.find((x) => x.id === st.roomId)?.rect;
      const hidden = r ? st.entities.filter((e) => (e.kind === "enemy" || e.kind === "boss") && e.hp > 0 && e.x >= r.x && e.x <= r.x + r.w && e.y >= r.y && e.y <= r.y + r.h) : [];
      hidden.sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y));
      for (const foe of this.side ? hidden : hidden.slice(0, 1)) {
        const dr = this.driveInRoom(foe, 0.6);
        if (this.side && dr.kind === "acted") return null;
        if (this.side && dr.kind === "arrived") {
          const beat = st.tick % 60;
          const buttons = (beat < 24 ? Button.Jump : 0) | (beat % 12 === 0 ? Button.Attack : 0);
          this.step(Combat.merge(this.withPresses({ ...NO_INPUT, moveX: Math.sign(foe.x - me.x) * 0.25, buttons }), fight, this.side));
          return null;
        }
        if (dr.kind === "move") {
          this.step(Combat.merge(this.withPresses({ ...dr.input, buttons: dr.input.buttons | ((st.tick & 15) === 0 ? Button.Attack : 0) }), fight, this.side));
          return null;
        }
      }
    }
    // A foe the task wants dead but out of reach: walk the route to it, swinging as we go.
    const foe = this.combat.target;
    if (fight.engaged && foe && foe.hp > 0) {
      const dr = sealed ? this.driveInRoom(foe, 1.0) : this.nav!.drive(foe.x, foe.y, 1.0, false);
      if (sealed && this.side && dr.kind === "acted") return null;
      if (dr.kind === "move") {
        this.step(Combat.merge(this.withPresses(dr.input), { ...fight, aim: fight.aim }, this.side));
        return null;
      }
      if (dr.kind === "acted") return null;
    }
    // Interaction tasks: press interact when the target is in reach and offered.
    if (target.interact && st.areaId === target.area) {
      const ent = this.findInteract(task);
      if (ent && (ent.flags & Flag.Interactable) && Math.hypot(ent.x - me.x, (this.side ? ent.y - ent.h / 2 : ent.y) - (this.side ? me.y - me.h / 2 : me.y)) < 2.2) {
        const t0 = this.pressT.get(ent.id) ?? -999;
        if (st.tick - t0 > 20) {
          this.pressT.set(ent.id, st.tick);
          this.step({ ...NO_INPUT, buttons: this.press(Button.Interact) });
          if (task.kind === "use") this.failed.set(taskKey(task), st.tick);
          return null;
        }
      }
      if (ent) {
        target.x = ent.x;
        target.y = ent.y;
      }
    }
    const nav = this.nav!;
    const r = target.r;
    const drive: Drive = nav.drive(target.x, target.y, r, target.exit);
    this.navNote = nav.lastNote;
    switch (drive.kind) {
      case "move":
        this.unreachableSince = -1;
        this.step(Combat.merge(this.withPresses(drive.input), fight, this.side));
        return null;
      case "acted":
        this.unreachableSince = -1;
        return null;
      case "arrived":
        this.unreachableSince = -1;
        this.onArrived(task, target);
        return null;
      case "unreachable": {
        if (this.unreachableSince < 0) this.unreachableSince = st.tick;
        this.navNote = drive.note;
        // Give the brain a chance to route around (blockers) before declaring it unreachable.
        if (st.tick - this.unreachableSince > 8 * 60) {
          this.failed.set(taskKey(task), st.tick);
          this.dirty = true;
          if (st.tick - this.unreachableSince > 20 * 60) return `cannot reach ${target.area} ${target.x.toFixed(1)},${target.y.toFixed(1)}: ${drive.note}`;
        }
        this.fightOrIdle();
        return null;
      }
    }
  }

  /** Is the player in a room whose own doors are shut by its seal? */
  /**
   * The ground a defend stage's hold guards: a square GUARD_REACH tiles round the live target. Regional games
   * only (an open world's missions have their own defend runs, dynamic/open/).
   */
  private guardRect(task: Task): { x: number; y: number; w: number; h: number } | undefined {
    if (this.spec.open || task.kind !== "hold" || !task.why.startsWith("defend ")) return undefined;
    const st = this.sim.state;
    if (st.areaId !== task.area) return undefined;
    const ref = task.why.slice("defend ".length);
    const t = st.entities.find((e) => e.kind === "object" && e.ref === ref && e.hp > 0);
    const x = t?.x ?? task.x;
    const y = t?.y ?? task.y;
    return { x: x - GUARD_REACH, y: y - GUARD_REACH, w: 2 * GUARD_REACH, h: 2 * GUARD_REACH };
  }

  private driveInRoom(foe: EntityView, r: number): Drive {
    const dr = this.nav!.drive(foe.x, foe.y, r, false);
    if (dr.kind !== "unreachable" || !(this.nav instanceof SideNav) || this.area.layout === "side_linear") return dr;
    const room = this.area.rooms.find((x) => x.id === this.sim.state.roomId)?.rect;
    const perch = room ? this.nav.perchUnder(foe.x, foe.y, room) : null;
    return perch ? this.nav.drive(perch.x, perch.y, 0.6, false) : dr;
  }

  private sealedIn(): boolean {
    const st = this.sim.state;
    if (!st.roomId) return false;
    if (this.side && st.sealFoes?.length) return true;
    for (const s of this.area.spawns) {
      if (s.room !== st.roomId || s.kind !== "object" || this.know.typeOf(s) !== "door" || this.know.gateOf(s)) continue;
      const e = st.entities.find((x) => x.kind === "object" && x.ref === s.ref);
      if (e && e.anim === "closed") return st.entities.some((x) => x.kind === "enemy" && x.hp > 0 && (x.flags & Flag.Hostile));
    }
    return false;
  }

  private withPresses(input: InputFrame): InputFrame {
    return { ...input, buttons: this.pressMask(input.buttons) };
  }
  /** Jump stays held as given (jumps need holding); other buttons are edge-triggered. */
  private pressMask(b: number): number {
    const edge = Button.Attack | Button.Secondary | Button.Special | Button.Dash | Button.Interact | Button.Item;
    return (b & ~edge) | (b & edge & ~this.prevButtons);
  }

  private stepFight(f: ReturnType<Combat["update"]>): void {
    const me = this.me();
    let input: InputFrame = { ...NO_INPUT };
    if (f.move) {
      if (this.side) input.moveX = Math.max(-1, Math.min(1, f.move.x));
      else {
        const n = Math.hypot(f.move.x, f.move.y);
        if (n > 0.05) {
          input.moveX = f.move.x / Math.max(1, n);
          input.moveY = f.move.y / Math.max(1, n);
        }
      }
    }
    // Keep the route walls in mind in side view: do not walk off a ledge into a pit while fighting.
    if (this.side && this.nav instanceof SideNav && input.moveX !== 0 && !this.nav.safeStep(Math.sign(input.moveX))) input.moveX = 0;
    // Jump is held (not edge-triggered) so a dodge jump reaches full height; release once to re-press.
    if (f.jump && this.side && (!(me.flags & Flag.Grounded) || !(this.held & Button.Jump))) input.buttons |= Button.Jump;
    input = Combat.merge(input, f, this.side);
    if (this.side && f.move && Math.abs(input.moveX) < 0.2 && f.aim) input.moveX = Math.sign(f.aim.x) * 0.25;
    this.step(this.withPresses(input));
  }

  private fightOrIdle(): void {
    const f = this.combat.update(null, {});
    if (f.engaged) this.stepFight(f);
    else this.step(NO_INPUT);
  }

  private findInteract(task: Task): EntityView | undefined {
    const st = this.sim.state;
    if (task.kind === "talk" || task.kind === "buy") return st.entities.find((e) => e.kind === "npc" && e.ref === task.npc);
    if (task.kind === "use") return st.entities.find((e) => e.kind === "object" && e.ref === task.ref);
    return undefined;
  }

  /** Where to go for a task: its own spot, or the next exit toward its area. */
  private resolve(task: Exclude<Task, { kind: "stuck" }>): { area: string; x: number; y: number; r: number; interact: boolean; exit: boolean } | null {
    const st = this.sim.state;
    if (task.area !== st.areaId) {
      const route = this.know.route(st.areaId, task.area, (e) => !e.gate || this.brain.gateOpen(e.gate));
      const ex = route?.[0];
      if (!ex) return null;
      return { area: st.areaId, x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2, r: 0, interact: false, exit: true };
    }
    switch (task.kind) {
      case "go":
        return { area: task.area, x: task.x, y: task.y, r: task.r, interact: false, exit: task.exit ?? false };
      case "talk":
      case "buy":
      case "use":
        return { area: task.area, x: task.x, y: task.y, r: 0.9, interact: true, exit: false };
      case "boss": {
        const b = st.entities.find((e) => e.kind === "boss" && e.ref === task.ref && e.hp > 0);
        // Close enough to strike from the body's edge: a goal inside a large boss's body (a scale-2 boss is 3.6 tiles
        // wide) is a place the player can never stand, so the plan found no way and the bot stood still beside a boss
        // that waited at home (sunken-library at tough).
        if (b) return { area: task.area, x: b.x, y: b.y, r: 1.2, interact: false, exit: false };
        return { area: task.area, x: task.x, y: task.y, r: 1.5, interact: false, exit: false };
      }
      case "hunt": {
        const me = this.me();
        let best: EntityView | undefined;
        let bd = Infinity;
        for (const e of st.entities) {
          if (e.kind !== "enemy" || e.hp <= 0 || !(e.flags & Flag.Hostile)) continue;
          if (task.refs.length && !task.refs.includes(e.ref)) continue;
          const d = Math.hypot(e.x - me.x, e.y - me.y);
          if (d < bd) {
            bd = d;
            best = e;
          }
        }
        if (best) return { area: task.area, x: best.x, y: best.y, r: 0.8, interact: false, exit: false };
        // Walk the enemy spawn points not yet visited.
        const sp = this.area.spawns.find((s) => s.kind === "enemy" && (!task.refs.length || task.refs.includes(s.ref)) && !this.consumed.has(`${this.area.id}:${s.uid}:seen`));
        if (sp) {
          if (Math.hypot(sp.x - me.x, sp.y - me.y) < 3) this.consumed.add(`${this.area.id}:${sp.uid}:seen`);
          return { area: task.area, x: sp.x, y: sp.y, r: 2, interact: false, exit: false };
        }
        return null;
      }
      case "hold": {
        // Waves count only once their enemies are down, and the next wave starts on its timer
        // either way: with nothing hostile near, go after the nearest one (the open wave's first).
        if (task.why === "survive the waves" && st.areaId === task.area) {
          const me = this.me();
          const ids = st.wave?.ids ?? [];
          let best: EntityView | undefined;
          let bd = Infinity;
          let near = Infinity;
          for (const e of st.entities) {
            if (e.kind !== "enemy" || e.hp <= 0 || !(e.flags & Flag.Hostile)) continue;
            const d = Math.hypot(e.x - me.x, e.y - me.y);
            near = Math.min(near, d);
            const rank = d - (ids.includes(e.id) ? 1000 : 0);
            if (rank < bd) { bd = rank; best = e; }
          }
          if (best && near > HOLD_REACH) return { area: task.area, x: best.x, y: best.y, r: 0.8, interact: false, exit: false };
        }
        return { area: task.area, x: task.x, y: task.y, r: 0.5, interact: false, exit: false };
      }
      case "push":
        return { area: task.area, x: task.block.x, y: task.block.y, r: 1.2, interact: false, exit: false };
    }
  }

  private onArrived(task: Task, target: { x: number; y: number }): void {
    if (task.kind === "push" && this.nav instanceof TopNav) {
      if (!this.solvePush(task)) {
        this.failed.set(taskKey(task), this.tick);
        this.navNote = "push block puzzle has no solution the bot can find";
      }
      return;
    }
    if (task.kind === "go" && task.r < 1) this.failed.set(taskKey(task), this.tick);
    this.dirty = true;
    void target;
    this.fightOrIdle();
  }

  /** Push-block puzzle: plan block pushes with a small BFS, then execute one push. */
  private solvePush(task: Extract<Task, { kind: "push" }>): boolean {
    return pushStep(this, task);
  }
}

// Late import to keep the module graph acyclic for type-only users.
import { pushStep } from "./push";

/** Cells within which a wave enemy is close enough to fight from where the bot holds. */
const HOLD_REACH = 6;
/** Cells round a defended target within which the bot fights what comes for it (inside the sim's DEFEND.threat). */
const GUARD_REACH = 6;

const round1 = (n: number) => Math.round(n * 10) / 10;

/** Build the world, start a sim and play one full game. */
export function playGame(spec: GameSpec, world: BuiltWorld, opts: BotOptions & { balance?: Record<string, number> }): PlaytestRun {
  const sim = createSim({ spec, world, seed: opts.seed, balance: opts.balance });
  const bot = new Bot(sim, spec, opts);
  return bot.run();
}
