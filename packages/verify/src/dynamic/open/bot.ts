import {
  BLOCKS, Button, Flag, NO_INPUT, SIM_ESCAPE_ALIVE, districtAt, handlingOf, type Area, type EntityView, type GameSpec, type InputFrame, type Sim, type SimEvent,
} from "@gen/spec";
import { Bot } from "../bot";
import { Combat, type CombatOut } from "../combat";
import { OpenNav, toward, type NavResult } from "./nav";
import { goalKey, type Goal, type OpenRunResult, type OpenStuck } from "./types";
import { Driver } from "./drive";
import { crossingNote } from "./explain";
import { Survival } from "./survival";
import { planDodge } from "../dodge";
import { bestWeapon, bossAhead, type Purchase } from "./arms";
import { Chaser } from "./chase";
import { pushStep } from "../push";
import { sneakNow } from "./sneak";
import { Lookout } from "./lookout";
import { RACE_MIN_SECONDS, StageWatch } from "./unplayed";
import { GuideWatch } from "./guidewatch";
import { eatChoice, starvingFood } from "./eat";
import { wildSource } from "./wild";
import type { FightSample } from "../balance";
import type { Human } from "../human/human";
import { TEMPER } from "../human/fight";
import { PaceLog } from "./pace";
import { Steady } from "./steady";

const PLACE_CELL = 16;
const SEALED_WAIT = 5;

const MAX_DODGES = 250;

export interface OpenBotOptions {
  seed: number;
  softlockSeconds?: number;
  maxRetries?: number;
  debug?: boolean;
  driveOver?: number;
  maxBossDeaths?: number;
  drill?: boolean;
  human?: Human;
}

export function failable(st: { timer?: number; fail?: readonly unknown[]; objective: { type: string } }, sim = 1): boolean {
  return (st.timer ?? 0) > 0 || (st.fail?.length ?? 0) > 0 || st.objective.type === "escort" || (st.objective.type === "escape" && sim >= SIM_ESCAPE_ALIVE);
}

export interface BossStart {
  ref: string;
  quest: string;
  save: string;
  first: FightSample | null;
  hp?: number;
}

export type Director = (bot: OpenBot) => { goal: Goal; label: string };

const SWEEP_TICKS = 15 * 60;

export class OpenBot {
  readonly body: Bot;
  readonly sim: Sim;
  readonly opts: Required<Omit<OpenBotOptions, "human">>;
  readonly human: Human | null;
  pace: PaceLog | null = null;
  readonly log: string[] = [];
  readonly driver: Driver;
  readonly chaser: Chaser;
  readonly survival: Survival | null;
  events: SimEvent[] = [];
  readonly listeners: ((e: SimEvent) => void)[] = [];
  goal: Goal = { kind: "stuck", why: "start", note: "" };
  label = "";
  retries = 0;
  drills = 0;
  drove = 0;
  shapeAt = -1e9;
  private readonly drilled = new Set<number>();
  private drillAt = { stage: -1, t: 0, left: -1 };
  private drilling = false;
  readonly failed = new Map<string, number>();
  accept: (quest: string) => boolean = () => true;
  director: Director = () => ({ goal: { kind: "stuck", why: "no director", note: "" }, label: "" });

  private navs = new Map<string, OpenNav>();
  private progressT = 0;
  private best = { key: "", d: Infinity, t: 0, left: Infinity };
  private shutSkip = new Map<number, number>();
  private decideT = -999;
  private dirty = true;
  private pressT = new Map<string, number>();
  private unreachableSince = -1;
  fishing: { item: string; area: string; x: number; y: number; wx: number; wy: number } | null = null;
  readonly fishBad = new Set<number>();
  private sealRest = 0;
  private nearMiss = { k: -1, t: 0 };
  private patch = { area: "", x: 0, y: 0, t: 0 };
  private stuckSince = -1;
  private lastHit = { x: -1, y: -1, t: -1 };
  private swingStart = -1;
  private craftTries = 0;
  private override: Goal | null = null;
  private eatT = -1e9;
  private inTrial = false;
  shopping: Purchase[] = [];
  readonly prepped = new Set<string>();
  shopFor = "";
  readonly rested = new Set<string>();
  readonly restSince = new Map<string, number>();
  private armT = -999;
  readonly bossFights: Record<string, { deaths: number; bestLeft: number }> = {};
  readonly bossStarts: BossStart[] = [];
  private bossT0 = 0;
  private bossDmg0 = 0;
  private dodgePlans = 0;
  private spotBump = 0;
  private questMark = "";
  private readonly unmovable = new Set<number>();
  private sideFor = { key: "", t: 0 };
  private smashing = { id: -1, hp: 0, t: 0, side: 0, until: -1 };
  private clearing: { id: number; until: number; x: number; y: number; boarded?: boolean; at?: { x: number; y: number; t: number; flip: number } } | null = null;
  private nextDodge = 0;
  private lastSeal: { area: string; x: number; y: number } | null = null;
  failNote = "";
  readonly lookout: Lookout;
  readonly handled: boolean;

  constructor(readonly real: Sim, readonly spec: GameSpec, opts: OpenBotOptions) {
    this.opts = { seed: opts.seed, softlockSeconds: opts.softlockSeconds ?? 60, maxRetries: opts.maxRetries ?? 1, debug: opts.debug ?? false, driveOver: opts.driveOver ?? 48, maxBossDeaths: opts.maxBossDeaths ?? 2, drill: opts.drill ?? false };
    const self = this;
    this.lookout = new Lookout((x, y) => real.solidAt(x, y));
    const steady = new Steady(spec);
    this.handled = handlingOf(spec) !== null;
    this.sim = {
      get spec() { return real.spec; },
      get world() { return real.world; },
      get state() { return real.state; },
      step: (i) => {
        let inp = i;
        if (self.quest && !self.inTrial && self.lookout.hold(spec, real.state, self.quest, i)) inp = { ...inp, moveX: 0, moveY: 0, buttons: inp.buttons & ~Button.Dash };
        if (steady.hold(real.state, inp.buttons)) inp = { ...inp, buttons: inp.buttons | Button.Secondary };
        real.step(self.quest && sneakNow(spec, real.state, self.quest) ? { ...inp, buttons: inp.buttons | Button.Sneak } : inp);
        if (!self.inTrial) self.stageWatch?.observe(real.state);
        if (!self.inTrial) self.guideWatch?.observe(real.state);
      },
      drainEvents() {
        const ev = real.drainEvents();
        if (self.inTrial) return ev;
        self.events = ev;
        for (const e of ev) {
          self.onEvent(e);
          for (const l of self.listeners) l(e);
        }
        return ev;
      },
      inject: (i) => real.inject(i),
      save: () => real.save(),
      load: (s) => real.load(s),
      solidAt: (x, y) => real.solidAt(x, y),
      blockAt: real.blockAt ? (x, y) => real.blockAt!(x, y) : undefined,
    };
    this.human = opts.human ?? null;
    this.body = new Bot(this.sim, spec, {
      seed: opts.seed, skill: this.human ? TEMPER[this.human.profile.id] : "mid", maxTrials: 0, maxDodges: 0, softlockSeconds: 1e9, gunner: true,
      ...(this.human ? { human: this.human } : {}),
    });
    if (this.human) this.body.situation = () => this.humanSituation();
    this.driver = new Driver(this);
    this.chaser = new Chaser(this);
    this.survival = (spec.blocks?.length ?? 0) > 0 ? new Survival(this) : null;
  }

  get state() {
    return this.real.state;
  }
  get tick(): number {
    return this.real.state.tick;
  }
  me(): EntityView {
    return this.body.me();
  }
  area(): Area {
    return this.real.world.areas[this.real.state.areaId]!;
  }
  nav(): OpenNav {
    const id = this.real.state.areaId;
    let n = this.navs.get(id);
    if (!n) {
      n = new OpenNav(this.body, this.real.world.areas[id]!);
      n.hold = this.handled;
      this.navs.set(id, n);
    }
    return n;
  }
  driving(): boolean {
    return !!this.real.state.open?.vehicle;
  }
  say(msg: string): void {
    if (this.log.length < 600) this.log.push(`[${(this.tick / 60).toFixed(1)}s ${this.real.state.areaId}] ${msg}`);
  }
  progress(): void {
    this.progressT = this.tick;
    this.dirty = true;
  }
  redecide(): void {
    this.dirty = true;
  }
  guideBuy(): Purchase | undefined {
    const st = this.real.state;
    const shop = st.shop;
    const asked = /^Buy (.+?) from /.exec(st.guide?.instruction ?? "")?.[1]?.toLowerCase();
    if (!shop || !asked) return undefined;
    let best: Purchase | undefined;
    let len = 0;
    for (const o of shop.items) {
      const name = this.spec.items.find((i) => i.id === o.item)?.name.toLowerCase() ?? "";
      if (name && name.length > len && asked.includes(name)) (best = { npc: shop.npc, item: o.item, price: o.price }), (len = name.length);
    }
    return best;
  }
  recentlyFailed(key: string, seconds = 20): boolean {
    const t = this.failed.get(key);
    return t !== undefined && this.tick - t < seconds * 60;
  }

  private onEvent(e: SimEvent): void {
    switch (e.t) {
      case "quest":
        this.say(`quest ${e.quest} ${e.state}: ${e.text}`);
        this.progress();
        break;
      case "mission":
        this.say(`mission ${e.quest} ${e.state}${e.text ? `: ${e.text}` : ""}`);
        if (e.state !== "failed") this.progress();
        break;
      case "area":
        this.say(`area ${e.from} -> ${e.to}`);
        this.progress();
        break;
      case "pickup": case "race": case "craft": case "ability":
        this.progress();
        break;
      case "fish":
        if (e.state === "catch") {
          this.say(`caught ${e.item}`);
          this.progress();
        }
        break;
      case "block":
        if (e.state !== "hit") this.progress();
        else this.lastHit = { x: e.x, y: e.y, t: this.tick };
        if (e.state === "placed") this.say(`placed ${e.block} at ${e.x},${e.y}`);
        break;
      case "vehicle":
        if (e.state === "enter" || e.state === "exit") {
          this.say(`vehicle ${e.ref} ${e.state}`);
          this.dirty = true;
        }
        break;
      case "wanted":
        this.say(`wanted ${e.from} -> ${e.level}`);
        if (e.level < e.from) this.progress();
        this.dirty = true;
        break;
      case "object":
        if (e.state === "break" || e.state === "open" || e.state === "use") this.progress();
        break;
      case "death":
        if (e.kind === "player") {
          const b = this.real.state.boss;
          if (b) {
            const left = Math.round((100 * b.hp) / Math.max(1, b.maxHp));
            const f = (this.bossFights[b.ref] ??= { deaths: 0, bestLeft: 100 });
            f.deaths++;
            f.bestLeft = Math.min(f.bestLeft, left);
            this.say(`player died fighting ${b.ref} (boss at ${left}%, phase ${b.phase})`);
            const rec = this.bossStarts.find((x) => x.ref === b.ref);
            if (rec && !rec.first) rec.first = this.fightSample(false, left);
          } else this.say("player died");
        }
        else this.dirty = true;
        break;
      case "boss": {
        if (e.state !== "intro") this.progress();
        const st = this.real.state;
        if (e.state === "intro" && !this.bossStarts.some((b) => b.ref === e.ref)) {
          this.bossT0 = st.tick;
          this.bossDmg0 = st.stats.damageTaken;
          this.bossStarts.push({ ref: e.ref, quest: this.quest, save: this.real.save(), first: null, hp: st.player.hp / Math.max(1, st.player.maxHp) });
        } else if (e.state === "intro") {
          const rec = this.bossStarts.find((b) => b.ref === e.ref)!;
          const hp = st.player.hp / Math.max(1, st.player.maxHp);
          if (hp > (rec.hp ?? 1) + 0.15) Object.assign(rec, { save: this.real.save(), hp });
        }
        const rec = this.bossStarts.find((b) => b.ref === e.ref);
        if (e.state === "defeated" && rec && !rec.first) rec.first = this.fightSample(true, 0);
        break;
      }
      default:
        break;
    }
  }

  quest = "";
  private stageWatch: StageWatch | null = null;
  private guideWatch: GuideWatch | null = null;

  private fightSample(won: boolean, left: number): FightSample {
    const st = this.real.state;
    return { won, seconds: (st.tick - this.bossT0) / 60, hpLostPct: (100 * (st.stats.damageTaken - this.bossDmg0)) / Math.max(1, st.player.maxHp), bossLeftPct: left };
  }

  step(input: InputFrame): void {
    const edge = Button.Attack | Button.Secondary | Button.Special | Button.Interact | Button.Item | Button.Jump | Button.Next | Button.Prev | Button.Reload;
    const b = (input.buttons & ~edge) | (input.buttons & edge & ~this.body.held);
    this.body.step({ ...input, buttons: b });
    this.pace?.tick(this.real.state, this.driving(), b, input.moveX !== 0 || input.moveY !== 0);
  }

  run(done: () => boolean, cap: number, walkIn?: () => boolean): OpenRunResult {
    const c0 = process.cpuUsage();
    const t0 = this.tick;
    let end = t0 + cap * 60;
    let onTheWay = !!walkIn;
    const deaths0 = this.state.stats.deaths;
    this.progressT = this.tick;
    this.stageWatch = this.quest ? new StageWatch(this.spec, this.quest, this.state) : null;
    this.guideWatch = this.quest ? new GuideWatch(this.spec, this.quest) : null;
    let outcome: OpenRunResult["outcome"] = "timeout";
    let stuck: OpenStuck | undefined;
    let error: string | undefined;
    try {
      for (;;) {
        if (done()) {
          outcome = "done";
          break;
        }
        const m = this.state.mode;
        if (m === "won") {
          outcome = "won";
          break;
        }
        if (m === "lost") {
          outcome = "lost";
          stuck = this.stuckInfo("the game was lost");
          break;
        }
        const lostTo = Object.entries(this.bossFights).find(([, f]) => f.deaths >= this.opts.maxBossDeaths);
        if (lostTo) {
          outcome = "lost";
          stuck = this.stuckInfo(`gave up on boss ${lostTo[0]}`);
          break;
        }
        if (onTheWay) {
          if (walkIn!()) end = Math.min(t0 + 2 * cap * 60, this.tick + cap * 60);
          else onTheWay = false;
        }
        if (this.tick >= end) {
          stuck = this.stuckInfo(`time cap of ${cap}s reached`);
          break;
        }
        if ((this.tick - this.progressT) / 60 > this.opts.softlockSeconds) {
          outcome = "softlock";
          stuck = this.stuckInfo(`no progress for ${this.opts.softlockSeconds}s`);
          break;
        }
        const before = this.tick;
        if (this.opts.drill && this.state.mode === "playing") this.drill();
        const why = this.decideAndStep();
        if (why) {
          outcome = why.startsWith("failed:") ? "failed" : "softlock";
          stuck = this.stuckInfo(why.replace(/^failed: /, ""));
          break;
        }
        if (this.tick === before) this.step(NO_INPUT);
      }
    } catch (err) {
      outcome = "error";
      error = err instanceof Error ? `${err.message}\n${(err.stack ?? "").split("\n").slice(1, 4).join("\n")}` : String(err);
      stuck = this.stuckInfo("bot error");
    }
    const c1 = process.cpuUsage(c0);
    const res: OpenRunResult = {
      outcome, seconds: round1((this.tick - t0) / 60), cpuMs: Math.round((c1.user + c1.system) / 1000),
      deaths: this.state.stats.deaths - deaths0, retries: this.retries, drove: round1(this.drove), log: this.log,
    };
    if (this.drills) res.drills = this.drills;
    const unplayed = this.stageWatch?.unplayed() ?? [];
    if (unplayed.length) res.unplayed = unplayed;
    const guide = this.guideWatch?.faults() ?? [];
    if (guide.length) res.guideFaults = guide;
    const stages = this.spec.quests.find((q) => q.id === this.quest)?.stages ?? [];
    const short = (this.stageWatch?.brief(RACE_MIN_SECONDS * 60) ?? []).filter((k) => stages[k]?.objective.type === "race");
    if (short.length) res.shortRaces = short;
    if (stuck) res.stuck = stuck;
    if (error) res.error = error;
    return res;
  }

  private sweep = { key: "", until: 0 };

  stuckInfo(note: string): OpenStuck {
    const p = this.me();
    const a = this.area();
    const g = this.goal;
    const nav = this.nav();
    const what = g.kind === "stuck" ? `${g.why}${g.note ? ` (${g.note})` : ""}` : g.why;
    const last = this.failNote || nav.lastNote;
    let extra = last && /^no progress|^time cap/.test(note) ? `; last route problem: ${last}` : "";
    if (/no walkable path|cannot reach|no progress/.test(note + extra) && "x" in g && g.area === a.id) {
      const why = crossingNote(this.spec, a, this.state, p.x, p.y, g.x, g.y);
      if (why) extra += `; ${why}`;
    }
    for (const [ref, f] of Object.entries(this.bossFights)) extra += `; lost to boss ${ref} ${f.deaths} time${f.deaths === 1 ? "" : "s"}, at best leaving it at ${f.bestLeft}% health`;
    return { area: a.id, x: round1(p.x), y: round1(p.y), district: districtAt(a, p.x, p.y), objective: `${this.label}: ${what}`, note: note + extra };
  }

  decideAndStep(): string | null {
    const st = this.state;
    switch (st.mode) {
      case "offer": {
        const q = st.open?.offer?.quest ?? "";
        if (this.human && this.reading(`offer:${q}`, () => {
          const o = st.open?.offer;
          return o ? `${o.title} ${o.desc} ${o.first}` : "";
        })) return null;
        const yes = this.accept(q);
        this.say(`offer ${q}: ${yes ? "accept" : "decline"}`);
        this.step({ ...NO_INPUT, ui: { type: yes ? "accept" : "decline" } });
        if (yes) this.progress();
        else this.failed.set(`offer:${q}`, this.tick);
        return null;
      }
      case "failed": {
        const f = st.open?.failed;
        if (this.human && this.reading(`failed:${f?.quest}:${this.retries + this.drills}`, () => `${f?.title ?? ""} ${f?.why ?? ""}`)) return null;
        this.say(`mission failed: ${f?.why ?? "?"}`);
        if (f?.canRetry && this.drilling) {
          this.drilling = false;
          this.drills++;
          this.step({ ...NO_INPUT, ui: { type: "retry" } });
          this.onRetry();
          this.progress();
          return null;
        }
        if (f?.canRetry && this.retries < this.opts.maxRetries) {
          this.retries++;
          this.step({ ...NO_INPUT, ui: { type: "retry" } });
          this.onRetry();
          this.progress();
          return null;
        }
        return `failed: mission ${f?.title ?? f?.quest ?? ""} failed${f?.why ? ` (${f.why})` : ""} after ${this.retries} retr${this.retries === 1 ? "y" : "ies"}`;
      }
      case "menu":
        this.step({ ...NO_INPUT, ui: { type: "menu", menu: "" } });
        return null;
      case "shop": {
        const shop = st.shop;
        const next = this.shopping.find((p) => p.npc === shop?.npc) ?? this.guideBuy();
        const offer = next ? shop?.items.find((i) => i.item === next.item) : undefined;
        if (next && this.shopping.includes(next)) this.shopping.splice(this.shopping.indexOf(next), 1);
        if (next && offer?.affordable) {
          this.say(`buy ${next.item} for ${offer.price}`);
          this.step({ ...NO_INPUT, ui: { type: "shop_buy", item: next.item } });
          this.progress();
        } else if (next) this.step(NO_INPUT);
        else this.step({ ...NO_INPUT, ui: { type: "close" } });
        return null;
      }
      case "sleep":
      case "transition":
        this.step(NO_INPUT);
        return null;
      case "playing":
        return this.play();
      default:
        this.body.decideAndStep();
        return null;
    }
  }

  private reading(key: string, text: () => string): boolean {
    const h = this.human!;
    if (key !== this.readKey) {
      this.readKey = key;
      const secs = h.readFor(text());
      h.tally.readSeconds += secs;
      this.readUntil = this.tick + Math.round(secs * 60);
    }
    if (this.tick >= this.readUntil) return false;
    this.step(NO_INPUT);
    return true;
  }
  private readKey = "";
  private readUntil = 0;
  private guideText = "";
  private readonly seenCells = new Set<string>();

  private cellKey(area: string, x: number, y: number): string {
    return `${area}:${Math.floor(x / PLACE_CELL)},${Math.floor(y / PLACE_CELL)}`;
  }
  private humanLooks(): void {
    const h = this.human!;
    const st = this.state;
    if ((st.tick & 15) !== 0) return;
    const p = this.me();
    this.seenCells.add(this.cellKey(st.areaId, p.x, p.y));
    const g = st.guide;
    const text = g ? `${g.instruction} ${g.reason ?? ""} ${g.how ?? ""}`.trim() : "";
    if (text && text !== this.guideText) {
      this.guideText = text;
      h.pause(h.readGuide(g!.instruction, g!.reason ?? "", g!.how ?? ""));
    }
  }
  private humanSituation(): { danger: boolean } {
    const st = this.state;
    const qv = this.quest ? st.quests.find((q) => q.id === this.quest && q.state === "active") : undefined;
    const type = qv ? this.spec.quests.find((q) => q.id === this.quest)?.stages[qv.stage]?.objective.type : undefined;
    const follow = type === "tail" || type === "chase" || type === "escort" || type === "race" || this.goal.kind === "chase" || this.goal.kind === "escape";
    return { danger: follow || this.driving() || (qv?.timeLeft ?? -1) >= 0 };
  }
  private humanGoal(g: Goal): void {
    const h = this.human!;
    if (!("x" in g) || !("area" in g) || g.kind === "chase" || this.humanSituation().danger) return h.knownPlace();
    const k = this.cellKey(g.area, g.x, g.y);
    if (this.seenCells.has(k)) return h.knownPlace();
    this.seenCells.add(k);
    h.newPlace();
  }

  private drill(): void {
    if (this.drilling || !this.quest) return;
    const qv = this.state.quests.find((q) => q.id === this.quest && q.state === "active");
    const st = qv ? this.spec.quests.find((q) => q.id === this.quest)?.stages[qv.stage] : undefined;
    if (!qv || !st || !failable(st, this.spec.meta.sim ?? 1) || this.drilled.has(qv.stage)) return;
    if (this.drillAt.stage !== qv.stage) {
      this.drillAt = { stage: qv.stage, t: this.tick, left: -1 };
      return;
    }
    const left = qv.timeLeft ?? -1;
    this.drillAt.left = Math.max(this.drillAt.left, left);
    const due = (st.timer ?? 0) > 0 ? left >= 0 && left < this.drillAt.left - 2 : this.tick - this.drillAt.t > 3 * 60;
    if (!due) return;
    this.drilled.add(qv.stage);
    this.drilling = true;
    this.say(`drill: failing stage ${qv.stage + 1} on purpose`);
    this.real.inject({ failQuest: this.quest });
    if (this.state.mode !== "failed") this.drilling = false;
  }

  private onRetry(): void {
    for (const n of this.navs.values()) n.invalidate();
    this.driver.onRetry();
    this.dirty = true;
  }

  private play(): string | null {
    const st = this.state;
    if (this.human) this.humanLooks();
    const qv = this.quest ? st.quests.find((q) => q.id === this.quest) : undefined;
    if (qv) {
      const k = `${qv.stage}:${qv.progress}`;
      if (k !== this.questMark) {
        this.questMark = k;
        this.progress();
      }
    }
    let stepped = false;
    if (this.dirty || st.tick - this.decideT > 30 || this.goal.kind === "skill") {
      const prev = goalKey(this.goal);
      const t0 = this.tick;
      let n = this.director(this);
      stepped = this.tick !== t0;
      const o = this.override;
      if (o && o.kind === "mine" && this.survival?.blockAt(o.x, o.y) && o.area === st.areaId && !this.survival.gaveUp(o.x, o.y)) n = { goal: o, label: n.label };
      else {
        if (o && o.kind === "mine" && this.survival?.gaveUp(o.x, o.y)) this.sealRest = st.tick + 30 * 60;
        this.override = null;
        const pg = this.goal;
        const guided = (g1: Goal): boolean => g1.kind === "mine" && /^guide: Break /.test(g1.why);
        const was = o && o.kind === "mine" ? o : guided(pg) && pg.kind === "mine" ? pg : null;
        const ng = n.goal;
        if (was && this.survival && was.area === st.areaId && !this.survival.gaveUp(was.x, was.y) && "x" in ng && ng.area === st.areaId && !guided(ng)) {
          this.nav().invalidate();
          const next = this.survival.sealNear(ng.x, ng.y, was, 2);
          if (next && Math.hypot(next.x - ng.x, next.y - ng.y) <= Math.hypot(was.x - ng.x, was.y - ng.y)) {
            this.override = { kind: "mine", area: st.areaId, x: next.x, y: next.y, why: `break the ${next.block} in the way` };
            this.say(`the wall is thicker: ${next.block} at ${next.x},${next.y} next`);
            n = { goal: this.override, label: n.label };
          }
        }
      }
      const hunt = !this.driving() && n.goal.kind !== "chase" ? starvingFood(this.spec, st) : null;
      const hg = hunt ? wildSource(this, hunt, `starving: get ${hunt}`) : null;
      if (hg && hg.kind !== "stuck") n = { goal: hg, label: n.label };
      this.goal = n.goal;
      this.label = n.label;
      this.dirty = false;
      this.decideT = st.tick;
      const k = goalKey(this.goal);
      if (k !== prev) {
        this.say(`goal ${this.goal.kind}: ${this.goal.why}${this.goal.kind === "stuck" ? ` (${this.goal.note})` : ""}`);
        if (this.opts.debug && st.guide) this.say(`  guide reason: ${st.guide.reason}; target ${JSON.stringify(st.guide.target)}`);
        this.best = { key: "", d: Infinity, t: 0, left: Infinity };
        this.unreachableSince = -1;
        if (this.human) this.humanGoal(this.goal);
      }
    }
    if (this.driving()) this.drove += 1 / 60;
    if ((!this.driving() || this.goal.kind === "chase") && st.open?.arsenal && st.tick - this.armT > 30) {
      this.armT = st.tick;
      const w = bestWeapon(this.spec, st, !st.boss && bossAhead(this.spec, st, this.quest));
      if (w) {
        this.say(`select weapon ${w}`);
        this.step({ ...NO_INPUT, ui: { type: "select_weapon", weapon: w } });
        return null;
      }
    }
    if (st.open?.needs?.hunger !== undefined && st.tick - this.eatT > 90) {
      const food = eatChoice(this.spec, st, this.quest);
      if (food) {
        this.eatT = st.tick;
        this.say(`eat ${food} (hunger ${Math.round((st.open.needs.hunger ?? 0) * 100)}%)`);
        this.step({ ...NO_INPUT, ui: { type: "eat", item: food } });
        return null;
      }
    }
    const pw = this.me();
    if (this.patch.area !== st.areaId || Math.hypot(pw.x - this.patch.x, pw.y - this.patch.y) > 6) this.patch = { area: st.areaId, x: pw.x, y: pw.y, t: st.tick };
    const held = st.tick - this.patch.t > 8 * 60 || st.tick - this.progressT > 45 * 60;
    if (this.survival && !this.override && held && st.tick >= this.sealRest && st.tick % 120 === 0 && st.tick - this.progressT > 12 * 60) {
      const g0 = this.goal;
      if ("x" in g0 && g0.area === st.areaId) {
        const p0 = this.me();
        if (Math.hypot(p0.x - g0.x, p0.y - g0.y) > 4) {
          const ls = this.lastSeal;
          const seal = this.survival.sealNear(g0.x, g0.y) ?? (ls && ls.area === st.areaId ? this.survival.sealNear(g0.x, g0.y, ls) : null);
          if (seal) {
            this.override = { kind: "mine", area: st.areaId, x: seal.x, y: seal.y, why: `break the ${seal.block} in the way` };
            this.say(`seal ${seal.block} in the way at ${seal.x},${seal.y} (no nearer for ${Math.round((st.tick - this.progressT) / 60)}s): mining it`);
            this.dirty = true;
          }
        }
      }
    }
    const g = this.goal;
    if (g.kind === "mine" && this.survival && /^guide: Break /.test(g.why)) this.lastSeal = { area: g.area, x: g.x, y: g.y };
    if (g.kind === "stuck") {
      if (this.stuckSince < 0) this.stuckSince = st.tick;
      if (st.tick - this.stuckSince > 8 * 60) return g.note || g.why;
      this.idle();
      return null;
    }
    this.stuckSince = -1;
    if (g.kind === "skill") {
      if (!stepped) this.idle();
      return null;
    }
    if (g.kind === "escape") {
      this.driver.escape(!!g.outrun);
      return null;
    }
    if (st.open?.build && g.kind !== "place") {
      this.step({ ...NO_INPUT, ui: { type: "build", item: "" } });
      return null;
    }
    if (this.clearing) {
      const c = this.clearing;
      const v = this.driving() ? st.entities.find((x) => x.id === st.open?.vehicle?.entity) : undefined;
      if (v && v.id !== c.id) {
        this.driver.getOut();
        return null;
      }
      if (v && Math.hypot(v.x - c.x, v.y - c.y) < 7 && st.tick < c.until) {
        if (!c.boarded) (c.boarded = true), (c.at = { x: v.x, y: v.y, t: st.tick, flip: 1 });
        const at = c.at!;
        if (st.tick - at.t > 90) {
          if (Math.hypot(v.x - at.x, v.y - at.y) < 0.5) at.flip = -at.flip;
          (at.x = v.x), (at.y = v.y), (at.t = st.tick);
        }
        const hx = Math.cos(v.dir);
        const hy = Math.sin(v.dir);
        const s = ((v.x - c.x) * hx + (v.y - c.y) * hy >= 0 ? 1 : -1) * at.flip;
        this.step({ ...NO_INPUT, moveX: hx * s, moveY: hy * s });
        return null;
      }
      if (v) {
        this.driver.getOut();
        return null;
      }
      const target = st.entities.find((x) => x.id === c.id);
      if (!c.boarded && target && st.tick < c.until) {
        const p0 = this.me();
        const edge = (e: EntityView) => Math.hypot(Math.max(0, Math.abs(p0.x - e.x) - e.w / 2), Math.max(0, Math.abs(p0.y - e.y) - e.h / 2));
        const nearest = st.entities.filter((x) => x.kind === "vehicle" && x.hp > 0).sort((a, b) => edge(a) - edge(b))[0];
        if (nearest?.id === target.id && edge(target) < 1.2) {
          if (st.tick - (this.pressT.get(`clear:${c.id}`) ?? -999) > 30) {
            this.pressT.set(`clear:${c.id}`, st.tick);
            this.step({ ...NO_INPUT, buttons: Button.Interact });
          } else this.step(NO_INPUT);
          return null;
        }
        const ox = nearest && nearest.id !== target.id ? target.x - nearest.x : target.x - p0.x;
        const oy = nearest && nearest.id !== target.id ? target.y - nearest.y : target.y - p0.y;
        const ol = Math.hypot(ox, oy) || 1;
        const r = Math.max(target.w, target.h) / 2 + 0.6;
        const nr = this.nav().drive(target.x + (ox / ol) * r * (nearest && nearest.id !== target.id ? 1 : -1), target.y + (oy / ol) * r * (nearest && nearest.id !== target.id ? 1 : -1), 0.3);
        if (nr.kind === "move") {
          this.step(nr.input);
          return null;
        }
      }
      if (st.tick >= c.until || c.boarded) this.clearing = null;
    }
    if (!this.area().open && st.entities.some((e) => e.kind === "object" && e.variant === "door" && e.anim === "closed")) {
      const me = this.me();
      const near = (e: EntityView) => e.kind === "enemy" && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && Math.hypot(e.x - me.x, e.y - me.y) < 16;
      const hidden = st.entities.filter((e) => near(e) && (e.flags & Flag.Hidden) !== 0).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
      if (hidden && !st.entities.some((e) => near(e) && !(e.flags & Flag.Hidden)) && Math.hypot(hidden.x - me.x, hidden.y - me.y) > 1.5) {
        return this.travel(hidden.x, hidden.y, 1.5, `draw out a hidden ${hidden.ref} sealing the room`, true);
      }
      const seen = st.entities.filter((e) => near(e) && !(e.flags & Flag.Hidden)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
      if (seen && this.unreachableSince >= 0 && this.tick - this.unreachableSince > SEALED_WAIT * 60 && Math.hypot(seen.x - me.x, seen.y - me.y) > 1.5) {
        return this.travel(seen.x, seen.y, 1.5, `clear the ${seen.ref} sealing the room`, true);
      }
    }
    if (g.kind === "craft") return this.doCraft(g);
    if (g.kind === "chase" && g.area === st.areaId) return this.chaser.step(g.entity, g.why);
    if (g.area !== st.areaId) {
      const ex = this.exitToward(g.area);
      if (!ex) return this.travelFailed(`no open way from ${st.areaId} to ${g.area}`);
      return this.travel(ex.x, ex.y, 0, `exit toward ${g.area}`, true);
    }
    const p = this.me();
    switch (g.kind) {
      case "go":
        return this.travel(g.x, g.y, g.r, g.why, !!g.exit || !!g.feet);
      case "hold":
        this.track(Math.hypot(p.x - g.x, p.y - g.y) < 3 ? 0 : Math.hypot(p.x - g.x, p.y - g.y));
        if (Math.hypot(p.x - g.x, p.y - g.y) > 1.2) return this.travel(g.x, g.y, 0.8, g.why, true);
        this.idle();
        return null;
      case "talk":
      case "use":
      case "board": {
        const e = this.interactTarget(g);
        const x = e?.x ?? g.x;
        const y = e?.y ?? g.y;
        const d = Math.hypot(p.x - x, p.y - y);
        const reach = g.kind === "board" ? 1.6 + (e ? Math.max(e.w, e.h) / 2 : 0) : 1.9;
        if (this.opts.debug && st.tick % 120 === 0) this.say(`${g.kind}: target ${e ? `${e.kind} ${e.ref} at ${e.x.toFixed(1)},${e.y.toFixed(1)} flags ${e.flags}` : "not in sight"}, me at ${p.x.toFixed(1)},${p.y.toFixed(1)}, d ${d.toFixed(2)} reach ${reach}, mode ${st.mode}`);
        if (d < reach && e && !this.driving()) {
          const other = g.kind === "board" ? this.closerPerson(e) ?? this.nearerVehicle(e) : this.closerVehicle(e, d) ?? (e.flags & Flag.Interactable ? null : this.state.entities.find((v) => v.id !== e.id && v.flags & Flag.Interactable) ?? null);
          if (other) {
            const key = goalKey(g);
            if (this.sideFor.key !== key) this.sideFor = { key, t: st.tick };
            if (e.flags & Flag.Interactable && st.tick - this.sideFor.t > 3 * 60 && st.tick - (this.pressT.get(key) ?? -999) > 90) {
              this.pressT.set(key, st.tick);
              this.step({ ...NO_INPUT, buttons: Button.Interact });
              return null;
            }
            const clear = g.kind === "board" ? null : this.clearSpot(e, key);
            if (clear) {
              const nr = this.nav().drive(clear.x, clear.y, 0.15);
              if (nr.kind === "move") this.step(nr.input);
              else this.walkTo(clear.x, clear.y);
              return null;
            }
            if (other.kind === "vehicle" && st.tick - this.sideFor.t > 4 * 60 && !(other.flags & Flag.Pursuing) && ((other.flags & Flag.Owned) !== 0 || st.player.abilities.includes("hotwire")) && !this.unmovable.has(other.id)) {
              this.unmovable.add(other.id);
              this.sideFor = { key, t: st.tick };
              this.clearing = { id: other.id, until: st.tick + 10 * 60, x: e.x, y: e.y };
              this.say(`moving ${other.ref} out of the way of ${e.ref}`);
              this.idle();
              return null;
            }
            const ax = e.x - other.x;
            const ay = e.y - other.y;
            const al = Math.hypot(ax, ay) || 1;
            const off = g.kind === "board" ? Math.max(e.w, e.h) / 2 + 0.6 : 1.1;
            const sx = e.x + (ax / al) * off;
            const sy = e.y + (ay / al) * off;
            const side = (k: number) => ({ x: e.x + (-ay / al) * off * k, y: e.y + (ax / al) * off * k });
            const touch = { x: e.x + (ax / al) * off * 0.5, y: e.y + (ay / al) * off * 0.5 };
            const spots = [{ x: sx, y: sy }, side(1), side(-1), touch].filter((q) => !this.sim.solidAt(q.x, q.y) && !this.onDoorway(q.x, q.y));
            const cur = spots[(Math.floor(st.tick / 180) + this.spotBump) % Math.max(1, spots.length)] ?? { x: sx, y: sy };
            if (Math.hypot(p.x - cur.x, p.y - cur.y) < 0.3) this.spotBump++;
            const q = spots[(Math.floor(st.tick / 180) + this.spotBump) % Math.max(1, spots.length)] ?? cur;
            const nr = this.nav().drive(q.x, q.y, 0.2);
            if (nr.kind === "move") this.step(nr.input);
            else this.walkTo(q.x, q.y);
            return null;
          }
        }
        if (d < reach && e && (g.kind === "board" || e.flags & Flag.Interactable)) {
          if (this.driving() && g.kind !== "board") {
            this.driver.getOut();
            return null;
          }
          const k = `${goalKey(g)}`;
          const t0 = this.pressT.get(k) ?? -999;
          if (st.tick - t0 > 24) {
            this.pressT.set(k, st.tick);
            this.step({ ...NO_INPUT, buttons: Button.Interact });
            return null;
          }
          this.idle();
          return null;
        }
        const nav = this.nav();
        nav.beside = g.kind !== "board";
        const detour = this.driving() && (this.driver.detourLeft ?? 0) > 2;
        const feet = !detour && (this.human ? d < this.opts.driveOver : !(this.driving() && d >= this.opts.driveOver));
        const out = this.travel(x, y, Math.max(0.9, reach - 0.6), g.why, feet);
        nav.beside = false;
        return out;
      }
      case "smash": {
        const e = this.state.entities.find((x) => x.id === g.entity);
        const x = e?.x ?? g.x;
        const y = e?.y ?? g.y;
        const d = Math.hypot(p.x - x, p.y - y) - (e ? Math.max(e.w, e.h) / 2 : 0.5);
        let reach = Math.max(1, this.body.meleeReach() * 0.85);
        if (reach > 2 && !this.lineClear(p.x, p.y, x, y)) reach = 1.2;
        this.track(Math.hypot(p.x - x, p.y - y));
        const sm = this.smashing;
        if (e && (sm.id !== e.id || e.hp < sm.hp)) this.smashing = { id: e.id, hp: e.hp, t: st.tick, side: sm.id === e.id ? sm.side : 0, until: -1 };
        if (e && d < reach && st.tick - this.smashing.t > 150 && st.tick >= this.smashing.until) {
          this.smashing.side++;
          this.smashing.t = st.tick;
          this.smashing.until = st.tick + 90;
        }
        if (e && st.tick < this.smashing.until && !this.driving()) {
          const a = Math.atan2(p.y - y, p.x - x) + (Math.PI / 2) * this.smashing.side;
          const r = Math.max(e.w, e.h) / 2 + 0.6;
          const nr = this.nav().drive(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.3);
          if (nr.kind === "move") {
            this.step(nr.input);
            return null;
          }
          this.smashing.until = -1;
        }
        if (d < reach) {
          if (this.driving()) {
            this.driver.getOut();
            return null;
          }
          const input: InputFrame = { ...NO_INPUT, aimX: x - p.x, aimY: y - p.y };
          if (st.tick % 8 === 0) input.buttons = Button.Attack;
          this.step(input);
          return null;
        }
        return this.travel(x, y, reach * 0.8, g.why, false);
      }
      case "push": {
        const f = this.body.combat.update(null, { engageR: 14 });
        if (f.engaged) {
          if (f.dodging || f.dist < 3.2) this.fight(f);
          else {
            const foe = this.body.combat.target!;
            return this.travel(foe.x, foe.y, 1.2, `${g.why}: clear the way first`, true, f);
          }
          return null;
        }
        this.body.syncArea();
        const before = this.state.entities.find((e) => e.variant === "push_block" && Math.hypot(e.x - g.block.x, e.y - g.block.y) < 1.5);
        if (!pushStep(this.body, { kind: "push", area: g.area, plate: g.plate, block: g.block, why: g.why })) {
          this.failed.set(goalKey(g), this.tick);
          return this.travelFailed(`${g.why}: the push-block puzzle has no solution the bot can find`);
        }
        const after = before ? this.state.entities.find((e) => e.id === before.id) : undefined;
        if (after && (Math.floor(after.x) !== Math.floor(before!.x) || Math.floor(after.y) !== Math.floor(before!.y))) this.progress();
        this.dirty = true;
        return null;
      }
      case "mine":
        return this.doMine(g);
      case "place":
        return this.doPlace(g);
      case "feed": {
        const e = this.state.entities.find((x) => x.id === g.entity);
        const x = e?.x ?? g.x;
        const y = e?.y ?? g.y;
        if (this.driving()) {
          this.driver.getOut();
          return null;
        }
        if (Math.hypot(p.x - x, p.y - y) < 1.6 && st.open?.needs?.prompt?.act === "feed") {
          const k = goalKey(g);
          if (st.tick - (this.pressT.get(k) ?? -999) > 20) {
            this.pressT.set(k, st.tick);
            this.progress();
            this.step({ ...NO_INPUT, aimX: x - p.x, aimY: y - p.y, buttons: Button.Interact });
          } else this.idle();
          return null;
        }
        return this.travel(x, y, 1, g.why, true);
      }
      case "fish": {
        if (this.driving()) {
          this.driver.getOut();
          return null;
        }
        const line = st.open?.needs?.fishing;
        if (line) {
          const k = "fish:reel";
          if (line.state === "bite" && st.tick - (this.pressT.get(k) ?? -999) > 12) {
            this.pressT.set(k, st.tick);
            this.progress();
            this.step({ ...NO_INPUT, aimX: line.x - p.x, aimY: line.y - p.y, buttons: Button.Interact });
          } else this.idle();
          return null;
        }
        if (Math.hypot(p.x - g.x, p.y - g.y) > 0.45) {
          const note = this.travel(g.x, g.y, 0.35, g.why, true);
          if (note && this.fishBad.size < 8) {
            this.fishBad.add(Math.floor(g.y) * this.area().w + Math.floor(g.x));
            this.fishing = null;
            this.unreachableSince = -1;
            this.dirty = true;
            this.say(`cannot reach the water's edge at ${g.x},${g.y}; trying another`);
            return null;
          }
          return note;
        }
        const ux = g.wx - p.x;
        const uy = g.wy - p.y;
        const ul = Math.hypot(ux, uy) || 1;
        const k = "fish:cast";
        if (st.open?.needs?.prompt?.act === "cast" && st.tick - (this.pressT.get(k) ?? -999) > 30) {
          this.pressT.set(k, st.tick);
          this.progress();
          this.step({ ...NO_INPUT, aimX: ux, aimY: uy, buttons: Button.Interact });
        } else this.step({ ...NO_INPUT, moveX: (ux / ul) * 0.25, moveY: (uy / ul) * 0.25, aimX: ux, aimY: uy });
        return null;
      }
      case "sleep": {
        const d = Math.hypot(p.x - g.x, p.y - g.y);
        if (d < 1.6) {
          const k = goalKey(g);
          if (st.tick - (this.pressT.get(k) ?? -999) > 40) {
            this.pressT.set(k, st.tick);
            this.step({ ...NO_INPUT, buttons: Button.Interact });
          } else this.idle();
          return null;
        }
        return this.travel(g.x, g.y, 1.2, g.why, true);
      }
      case "hunt":
      case "boss": {
        if (g.kind === "hunt" && this.nav().lastNote.startsWith("no walkable path")) this.sweep = { key: goalKey(g), until: st.tick + SWEEP_TICKS };
        const sweeping = g.kind === "hunt" && this.sweep.key === goalKey(g) && st.tick < this.sweep.until;
        const others = sweeping ? [...new Set(st.entities.filter((e) => e.kind === "enemy" && e.hp > 0 && (e.flags & Flag.Hostile) !== 0 && !(e.flags & Flag.Hidden)).map((e) => e.ref))] : [];
        const hunted = g.kind === "hunt" ? (others.length ? [...new Set([...g.refs, ...others])] : g.refs) : [];
        const f = this.body.combat.update(null, { boss: g.kind === "boss" ? g.ref : undefined, huntRefs: g.kind === "hunt" ? hunted : undefined, provoke: true, engageR: 14 });
        if (f.engaged && this.driving()) {
          this.driver.getOut();
          return null;
        }
        if (g.kind === "boss" && f.threat > 0 && f.residual > 0 && this.dodgePlans < MAX_DODGES && st.tick >= this.nextDodge && !this.area().open) {
          this.dodgePlans++;
          this.inTrial = true;
          let ok = false;
          try {
            ok = planDodge(this.body, f);
          } finally {
            this.inTrial = false;
          }
          if (ok) return null;
          this.nextDodge = st.tick + 8;
        }
        if (f.engaged && (f.dodging || f.dist < 3.2)) {
          this.progressT = Math.max(this.progressT, st.tick - 30 * 60);
          this.fight(f);
          return null;
        }
        let foe = this.body.combat.target;
        if (g.kind === "hunt" && !(foe && foe.hp > 0 && hunted.includes(foe.ref))) {
          const me = this.me();
          let bd = Infinity;
          for (const e of st.entities) {
            if (e.kind !== "enemy" || e.hp <= 0) continue;
            if (sweeping && others.length ? g.refs.includes(e.ref) || !others.includes(e.ref) || !(e.flags & Flag.Hostile) : !g.refs.includes(e.ref)) continue;
            const d = Math.hypot(e.x - me.x, e.y - me.y);
            if (d < bd) (bd = d), (foe = e);
          }
        }
        const tx = foe && foe.hp > 0 ? foe.x : g.x;
        const ty = foe && foe.hp > 0 ? foe.y : g.y;
        return this.travel(tx, ty, 1.2, g.why, f.engaged, f);
      }
    }
    return null;
  }

  private doMine(g: Extract<Goal, { kind: "mine" }>): string | null {
    const p = this.me();
    const d = Math.hypot(p.x - g.x, p.y - g.y);
    const reach = BLOCKS.reach - 0.5;
    if (d > reach) {
      this.swingStart = -1;
      if (this.driving()) {
        const r = this.travel(g.x, g.y, 4, g.why, false);
        return r;
      }
      const k = Math.floor(g.y) * 4096 + Math.floor(g.x);
      if (this.nearMiss.k !== k || d > reach + 1.5) this.nearMiss = { k, t: this.tick };
      else if (this.tick - this.nearMiss.t > 8 * 60) {
        this.survival?.bad.set(Math.floor(g.y) * this.area().w + Math.floor(g.x), this.tick);
        this.say(`cannot get within reach of the block at ${g.x},${g.y}; trying another`);
        this.nearMiss = { k: -1, t: 0 };
        this.dirty = true;
        this.idle();
        return null;
      }
      return this.travel(g.x, g.y, reach - 0.3, g.why, true);
    }
    if (this.driving()) {
      this.driver.getOut();
      return null;
    }
    if (this.swingStart < 0) this.swingStart = this.tick;
    const hitHere = Math.floor(this.lastHit.x) === Math.floor(g.x) && Math.floor(this.lastHit.y) === Math.floor(g.y) && this.tick - this.lastHit.t < 4 * 60;
    if (hitHere) this.progressT = Math.max(this.progressT, this.tick - 20 * 60);
    if (!hitHere && this.tick - this.swingStart > 6 * 60) {
      const area = this.area();
      this.survival?.bad.set(Math.floor(g.y) * area.w + Math.floor(g.x), this.tick);
      this.say(`no hit lands on the block at ${g.x},${g.y}; trying another`);
      this.swingStart = -1;
      this.dirty = true;
      this.idle();
      return null;
    }
    const f = this.body.combat.update(null, {});
    if (f.engaged && (f.dodging || f.dist < 2.2)) {
      this.fight(f);
      return null;
    }
    const input: InputFrame = { ...NO_INPUT, aimX: g.x - p.x, aimY: g.y - p.y, cursor: { x: g.x, y: g.y } };
    if (d > 1.2) {
      input.moveX = ((g.x - p.x) / d) * 0.25;
      input.moveY = ((g.y - p.y) / d) * 0.25;
    }
    if (this.tick % 10 === 0) input.buttons = Button.Attack;
    this.step(input);
    return null;
  }

  private doCraft(g: Extract<Goal, { kind: "craft" }>): string | null {
    const st = this.state;
    if (g.station) {
      const area = Object.values(this.real.world.areas).find((a) => a.open);
      if (area && st.areaId !== area.id) {
        const ex = this.exitToward(area.id);
        if (!ex) return this.travelFailed(`no way back to the open area to reach a station`);
        return this.travel(ex.x, ex.y, 0, "back outside to the station", true);
      }
      const p = this.me();
      if (Math.hypot(p.x - g.station.x, p.y - g.station.y) > BLOCKS.stationReach - 0.8) return this.travel(g.station.x, g.station.y, BLOCKS.stationReach - 1, g.why, true);
    }
    const rv = st.open?.recipes.find((r) => r.id === g.recipe);
    if (rv && (!rv.can || (rv.station && !rv.near))) {
      this.craftTries++;
      if (this.craftTries > 30) {
        this.failed.set(goalKey(g), this.tick);
        this.craftTries = 0;
        return `cannot craft ${g.recipe}: ${!rv.can ? "inputs missing" : `no ${rv.station} in reach`}`;
      }
      this.dirty = true;
      this.idle();
      return null;
    }
    this.craftTries = 0;
    this.say(`craft ${g.recipe} x${g.n}`);
    this.step({ ...NO_INPUT, ui: { type: "craft", recipe: g.recipe, n: g.n } });
    this.dirty = true;
    return null;
  }

  private doPlace(g: Extract<Goal, { kind: "place" }>): string | null {
    const st = this.state;
    const p = this.me();
    const d = Math.hypot(p.x - g.x, p.y - g.y);
    if (d > BLOCKS.reach - 0.5 || d < 1.1) {
      if (d < 1.1) {
        this.step({ ...NO_INPUT, moveX: p.x - g.x || 1, moveY: p.y - g.y });
        return null;
      }
      return this.travel(g.x, g.y, BLOCKS.reach - 0.8, g.why, true);
    }
    if (this.driving()) {
      this.driver.getOut();
      return null;
    }
    const b = st.open?.build;
    if (!b || b.item !== g.item) {
      this.step({ ...NO_INPUT, ui: { type: "build", item: g.item } });
      return null;
    }
    const at = Math.floor(b.x) === Math.floor(g.x) && Math.floor(b.y) === Math.floor(g.y);
    if (at && !b.ok) {
      const area = this.area();
      this.survival?.badPlace.set(Math.floor(g.y) * area.w + Math.floor(g.x), this.tick);
      this.say(`cannot place ${g.item} at ${g.x},${g.y}: ${b.why}`);
      this.dirty = true;
      this.step({ ...NO_INPUT, cursor: { x: g.x, y: g.y } });
      return null;
    }
    const input: InputFrame = { ...NO_INPUT, cursor: { x: g.x, y: g.y } };
    if (at && b.ok && this.tick % 12 === 0) input.buttons = Button.Attack;
    this.step(input);
    return null;
  }

  trackDistance(d: number): void {
    this.track(d);
  }

  private shutFoe(): EntityView | null {
    const st = this.state;
    const ids = st.sealFoes;
    if (!ids?.length || !st.roomId || st.boss) return null;
    const p = this.me();
    let best: EntityView | null = null;
    let bd = Infinity;
    for (const e of st.entities) {
      if (e.hp <= 0 || !ids.includes(e.id)) continue;
      if (this.body.combat.gaveUpOn(e.id) || (this.shutSkip.get(e.id) ?? -1) > this.tick) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd || (d === bd && best !== null && e.id < best.id)) (best = e), (bd = d);
    }
    return best;
  }

  private track(d: number): void {
    const k = goalKey(this.goal);
    if (this.best.key !== k) this.best = { key: k, d, t: this.tick, left: Infinity };
    else if (d < this.best.d - 1.5) {
      this.best.d = d;
      this.best.t = this.tick;
      this.progressT = this.tick;
    }
    const left = this.driving() ? this.driver.detourLeft : this.nav().routeLeft;
    if (left !== null && left < this.best.left - 3) {
      if (this.best.left !== Infinity) {
        this.best.t = this.tick;
        this.progressT = this.tick;
      }
      this.best.left = left;
    }
  }

  travel(x: number, y: number, r: number, why: string, feet: boolean, fight?: CombatOut): string | null {
    const foe = fight ? null : this.shutFoe();
    if (foe) {
      x = foe.x;
      y = foe.y;
      r = 1.2;
      feet = true;
    }
    const p = this.me();
    if (!foe) this.track(Math.hypot(p.x - x, p.y - y));
    else if (this.best.key === goalKey(this.goal)) this.best.t = this.tick;
    const g = this.goal;
    const rt = this.nav().currentRoute;
    const straight = Math.hypot(p.x - x, p.y - y);
    const detour = rt && rt.length > straight * 1.4 + 10 ? 45 : 20;
    if (this.best.key === goalKey(g) && this.tick - this.best.t > detour * 60 && straight > r + 1.5) {
      this.best.t = this.tick;
      this.say(`no headway on ${g.kind} ${g.why}; trying another way`);
      this.nav().release();
      return this.travelFailed(`${why}: no headway for 20s at ${p.x.toFixed(1)},${p.y.toFixed(1)}`, true);
    }
    const keep = g.kind === "go" && !!g.drive && this.driving();
    const wide = g.kind === "go" && g.drive ? this.driver.tooWide(x, y) : null;
    if (wide) this.failNote = wide;
    if (keep) {
      if (Math.hypot(p.x - x, p.y - y) <= r) {
        this.driver.coast();
        this.step(g.brake ? this.driver.brakeInput() : NO_INPUT);
        return null;
      }
      if (this.driver.driveTo(x, y, r, { mustDrive: true }) === null) return null;
    } else if (g.kind === "go" && g.drive && !this.driving() && this.driver.candidate({ mustDrive: true })) {
      if (this.driver.driveTo(x, y, r, { mustDrive: true }) === null) return null;
    } else if (!feet && this.driver.wantsToDrive(x, y, r)) {
      const res = this.driver.driveTo(x, y, r);
      if (res === null) return null;
    } else if (this.driving()) {
      this.driver.getOut();
      return null;
    }
    const f = fight ?? this.body.combat.update(null, {});
    if (f.engaged && (f.dodging || f.dist < 3.2)) {
      this.fight(f);
      return null;
    }
    const nav = this.nav();
    if (nav.stuck > 2 || nav.lastNote.startsWith("no walkable path")) {
      const p1 = this.me();
      const door = this.state.entities.find((e) => e.kind === "object" && e.variant === "door" && e.anim !== "open" && (e.flags & Flag.Interactable) !== 0 && Math.hypot(e.x - p1.x, e.y - p1.y) < 1.8);
      if (door) {
        const k = `door:${door.id}`;
        if (this.tick - (this.pressT.get(k) ?? -999) > 30) {
          this.pressT.set(k, this.tick);
          this.say(`open the door ${door.ref}`);
          this.step({ ...NO_INPUT, aimX: door.x - p1.x, aimY: door.y - p1.y, buttons: Button.Interact });
          return null;
        }
      }
    }
    if (nav.stuck > 4 && !this.clearing) {
      const p0 = this.me();
      const mayTake = (e: EntityView) => (e.flags & Flag.Owned) !== 0 || this.state.player.abilities.includes("hotwire");
      const blocker = this.state.entities.find((e) => e.kind === "vehicle" && e.hp > 0 && Math.hypot(e.vx, e.vy) < 0.5 && !(e.flags & Flag.Pursuing) && mayTake(e) && !this.unmovable.has(e.id) && Math.hypot(e.x - p0.x, e.y - p0.y) < Math.max(e.w, e.h) / 2 + 1.2);
      if (blocker) {
        this.unmovable.add(blocker.id);
        this.clearing = { id: blocker.id, until: this.tick + 10 * 60, x: blocker.x, y: blocker.y };
        this.say(`moving ${blocker.ref} out of the way`);
        this.idle();
        return null;
      }
    }
    const res: NavResult = nav.drive(x, y, r);
    switch (res.kind) {
      case "move":
        this.unreachableSince = -1;
        this.step(Combat.merge(res.input, f, false));
        return null;
      case "arrived":
        this.unreachableSince = -1;
        this.dirty = true;
        this.idle();
        return null;
      case "unreachable": {
        const p1 = this.me();
        const door = this.state.entities.find((e) => e.kind === "object" && e.variant === "door" && (e.flags & Flag.Interactable) !== 0 && Math.hypot(e.x - p1.x, e.y - p1.y) < 1.8);
        if (door) {
          const k = `door:${door.id}`;
          if (this.tick - (this.pressT.get(k) ?? -999) > 30) {
            this.pressT.set(k, this.tick);
            this.say(`open the door ${door.ref}`);
            this.step({ ...NO_INPUT, aimX: door.x - p1.x, aimY: door.y - p1.y, buttons: Button.Interact });
          } else this.step(toward(p1, door.x, door.y));
          return null;
        }
        if (foe) {
          this.shutSkip.set(foe.id, this.tick + 20 * 60);
          this.idle();
          return null;
        }
        return this.travelFailed(`${why}: ${res.note}`);
      }
      default:
        return null;
    }
  }

  private travelFailed(note: string, now = false): string | null {
    if (this.opts.debug && this.tick % 30 === 0) this.say(`travel failed: ${note}`);
    if (this.unreachableSince < 0) this.unreachableSince = this.tick;
    if (now) this.failed.set(goalKey(this.goal), this.tick);
    this.failNote = note;
    const g = this.goal;
    if (this.survival && "x" in g && g.area === this.state.areaId && !this.override) {
      const ls = this.lastSeal;
      const seal = this.survival.sealNear(g.x, g.y) ?? (ls && ls.area === this.state.areaId ? this.survival.sealNear(g.x, g.y, ls) : null);
      if (seal && !(g.kind === "mine" && Math.floor(g.x) === Math.floor(seal.x) && Math.floor(g.y) === Math.floor(seal.y))) {
        this.override = { kind: "mine", area: this.state.areaId, x: seal.x, y: seal.y, why: `break the ${seal.block} in the way` };
        this.say(`seal ${seal.block} in the way at ${seal.x},${seal.y} (${note}): mining it`);
        this.unreachableSince = -1;
        this.dirty = true;
        this.idle();
        return null;
      }
    }
    if (g.kind === "mine" && this.survival) {
      const a = this.area();
      this.survival.bad.set(Math.floor(g.y) * a.w + Math.floor(g.x), this.tick);
      this.dirty = true;
    }
    if (this.tick - this.unreachableSince > 6 * 60) {
      this.failed.set(goalKey(this.goal), this.tick);
      this.dirty = true;
    }
    if (this.tick - this.unreachableSince > 25 * 60) return `cannot reach the goal: ${note}`;
    this.idle();
    return null;
  }

  wayOut(): { x: number; y: number } | null {
    const open = Object.values(this.real.world.areas).find((a) => a.open);
    if (!open || this.state.areaId === open.id) return null;
    return this.exitToward(open.id);
  }

  private exitToward(area: string): { x: number; y: number } | null {
    const route = this.body.know.route(this.state.areaId, area, (e) => !e.gate || this.body.brain.gateOpen({ kind: e.gate.kind, ref: e.gate.ref, n: e.gate.n }));
    const ex = route?.[0];
    return ex ? { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 } : null;
  }

  private clearBad: { key: string; spots: Set<string>; at: string; since: number } = { key: "", spots: new Set(), at: "", since: 0 };

  private onDoorway(x: number, y: number): boolean {
    const pad = 0.45;
    return this.area().exits.some((ex) => x >= ex.rect.x - pad && x <= ex.rect.x + ex.rect.w + pad && y >= ex.rect.y - pad && y <= ex.rect.y + ex.rect.h + pad);
  }

  private clearSpot(t: EntityView, key: string): { x: number; y: number } | null {
    const p = this.me();
    const tick = this.state.tick;
    const bad = this.clearBad;
    if (bad.key !== key) this.clearBad = { key, spots: new Set(), at: "", since: tick };
    const half = Math.max(t.w, t.h) / 2;
    const rivals = this.state.entities.filter((v) => v.id !== t.id && v.id !== p.id && Math.hypot(v.x - t.x, v.y - t.y) < 6
      && (v.kind === "vehicle" ? v.hp > 0 : v.kind === "npc" || (v.kind === "object" && (v.flags & Flag.Interactable) !== 0)));
    const name = (q: { x: number; y: number }) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`;
    let best: { x: number; y: number } | null = null;
    let bd = Infinity;
    for (const r of [0.9, 1.25]) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const q = { x: t.x + Math.cos(a) * r, y: t.y + Math.sin(a) * r };
        if (this.sim.solidAt(q.x, q.y) || this.onDoorway(q.x, q.y) || this.clearBad.spots.has(name(q))) continue;
        let ok = true;
        for (const v of rivals) {
          if (v.kind === "vehicle") {
            const edge = Math.hypot(Math.max(0, Math.abs(q.x - v.x) - v.w / 2), Math.max(0, Math.abs(q.y - v.y) - v.h / 2));
            if (edge < 0.35 || r - half > edge - 0.08) ok = false;
          } else if (Math.hypot(q.x - v.x, q.y - v.y) < r + 0.08) ok = false;
          if (!ok) break;
        }
        if (!ok) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        if (d < bd) (bd = d), (best = q);
      }
    }
    if (!best) return null;
    const at = name(best);
    if (bd < 0.3) {
      if (this.clearBad.at !== at) (this.clearBad.at = at), (this.clearBad.since = tick);
      else if (tick - this.clearBad.since > 60) {
        this.clearBad.spots.add(at);
        return this.clearSpot(t, key);
      }
    } else if (this.clearBad.at !== at) (this.clearBad.at = at), (this.clearBad.since = tick);
    return best;
  }

  private closerVehicle(t: EntityView, d: number): EntityView | null {
    const p = this.me();
    const dt = d - Math.max(t.w, t.h) / 2;
    for (const v of this.state.entities) {
      if (v.id === t.id) continue;
      let dv: number;
      if (v.kind === "vehicle") {
        if (v.hp <= 0) continue;
        dv = Math.hypot(Math.max(0, Math.abs(p.x - v.x) - v.w / 2), Math.max(0, Math.abs(p.y - v.y) - v.h / 2));
      } else if (v.flags & Flag.Interactable) dv = Math.hypot(v.x - p.x, v.y - p.y) - Math.max(v.w, v.h) / 2;
      else continue;
      if (dv < 2 && dv <= dt + 0.05) return v;
    }
    return null;
  }

  private nearerVehicle(v: EntityView): EntityView | null {
    const p = this.me();
    const edge = (u: EntityView) => Math.hypot(Math.max(0, Math.abs(p.x - u.x) - u.w / 2), Math.max(0, Math.abs(p.y - u.y) - u.h / 2));
    const dv = edge(v);
    for (const u of this.state.entities) {
      if (u.id === v.id || u.kind !== "vehicle" || u.hp <= 0) continue;
      if (edge(u) <= dv + 0.05 && edge(u) < 2) return u;
    }
    return null;
  }

  private closerPerson(v: EntityView): EntityView | null {
    const p = this.me();
    const dv = Math.hypot(Math.max(0, Math.abs(p.x - v.x) - v.w / 2), Math.max(0, Math.abs(p.y - v.y) - v.h / 2));
    for (const e of this.state.entities) {
      if (e.id === v.id || e.kind === "vehicle" || !(e.flags & Flag.Interactable)) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) - Math.max(e.w, e.h) / 2 <= dv + 0.05) return e;
    }
    return null;
  }

  private interactTarget(g: Extract<Goal, { kind: "talk" | "use" | "board" }>): EntityView | undefined {
    const st = this.state;
    const p = this.me();
    if (g.kind === "board") return st.entities.find((e) => e.id === g.entity);
    if (g.kind === "use" && g.entity !== undefined) return st.entities.find((e) => e.id === g.entity);
    let best: EntityView | undefined;
    let bd = Infinity;
    for (const e of st.entities) {
      if (g.kind === "talk" ? e.kind !== "npc" || e.ref !== g.npc : e.kind !== "object" || e.ref !== g.ref) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  idle(): void {
    const f = this.body.combat.update(null, {});
    if (f.engaged && this.driving()) {
      this.step(NO_INPUT);
      return;
    }
    if (f.engaged) this.fight(f);
    else this.step(NO_INPUT);
  }

  fight(f: CombatOut): void {
    let input: InputFrame = { ...NO_INPUT };
    if (f.move) {
      const n = Math.hypot(f.move.x, f.move.y);
      if (n > 0.05) {
        input.moveX = f.move.x / Math.max(1, n);
        input.moveY = f.move.y / Math.max(1, n);
      }
    }
    input = Combat.merge(input, f, false);
    this.step(input);
  }

  private lineClear(ax: number, ay: number, bx: number, by: number): boolean {
    const d = Math.hypot(bx - ax, by - ay);
    const n = Math.ceil(d / 0.25);
    for (let i = 1; i < n - 1; i++) if (this.real.solidAt(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return false;
    return true;
  }

  walkTo(x: number, y: number): void {
    this.step(toward(this.me(), x, y));
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10;
