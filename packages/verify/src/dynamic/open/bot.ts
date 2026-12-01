/**
 * The open-world playtest bot (docs/OPENWORLD.md, "Playtest bots (V2)").
 *
 * Same body and brain split as the regional bot: the body is the regional `Bot`
 * (stepping, events, combat, dialogue and shop modes), driven by this class's own
 * loop because an open world needs other navigation (roads and a local window,
 * nav.ts), other modes (offer, failed, menu, sleep) and other skills (driving,
 * escaping, gathering, crafting, building, in ./skills). What to do comes from a
 * director (director.ts): normally the engine's own guide, so a run also tests that
 * the guide tells the truth.
 *
 * Every run has a hard cap in simulated seconds and a softlock window; a run that
 * cannot finish ends with a stuck report saying where, on what, and why.
 */
import {
  Button, Flag, NO_INPUT, districtAt, type Area, type EntityView, type GameSpec, type InputFrame, type Sim, type SimEvent,
} from "@gen/spec";
import { Bot } from "../bot";
import { Combat, type CombatOut } from "../combat";
import { OpenNav, toward, type NavResult } from "./nav";
import { goalKey, type Goal, type OpenRunResult, type OpenStuck } from "./types";
import { Driver } from "./drive";
import { crossingNote } from "./explain";

export interface OpenBotOptions {
  seed: number;
  /** Simulated seconds without progress before a run counts as a softlock (default 60). */
  softlockSeconds?: number;
  /** Retries of a failed mission stage before the run fails (default 1: one more try by another route). */
  maxRetries?: number;
  /** Log a line per goal change and every few seconds (debugging). */
  debug?: boolean;
  /** Drive when the road route is longer than this (tiles); Infinity never drives. Default 48. */
  driveOver?: number;
}

/** What to do next, with a label for reports ("m1_wheels stage 1: ..."). */
export type Director = (bot: OpenBot) => { goal: Goal; label: string };

export class OpenBot {
  readonly body: Bot;
  readonly sim: Sim;
  readonly opts: Required<OpenBotOptions>;
  readonly log: string[] = [];
  readonly driver: Driver;
  /** Events of the last committed step. */
  events: SimEvent[] = [];
  /** Listeners on every event (skills, the orchestrator). */
  readonly listeners: ((e: SimEvent) => void)[] = [];
  goal: Goal = { kind: "stuck", why: "start", note: "" };
  label = "";
  retries = 0;
  drove = 0;
  /** Goals that failed recently, by key, with the tick. */
  readonly failed = new Map<string, number>();
  /** Answer for the offer card: accept this quest's offer (others are declined). */
  accept: (quest: string) => boolean = () => true;
  director: Director = () => ({ goal: { kind: "stuck", why: "no director", note: "" }, label: "" });

  private navs = new Map<string, OpenNav>();
  private progressT = 0;
  private best = { key: "", d: Infinity };
  private decideT = -999;
  private dirty = true;
  private pressT = new Map<string, number>();
  private unreachableSince = -1;
  private stuckSince = -1;

  constructor(readonly real: Sim, readonly spec: GameSpec, opts: OpenBotOptions) {
    this.opts = { seed: opts.seed, softlockSeconds: opts.softlockSeconds ?? 60, maxRetries: opts.maxRetries ?? 1, debug: opts.debug ?? false, driveOver: opts.driveOver ?? 48 };
    // A tap on drainEvents so this loop sees what the body processes. No forward-model trials run
    // (maxTrials and maxDodges 0), so every event seen is committed.
    const self = this;
    this.sim = {
      get spec() { return real.spec; },
      get world() { return real.world; },
      get state() { return real.state; },
      step: (i) => real.step(i),
      drainEvents() {
        const ev = real.drainEvents();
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
    this.body = new Bot(this.sim, spec, { seed: opts.seed, skill: "mid", maxTrials: 0, maxDodges: 0, softlockSeconds: 1e9 });
    this.driver = new Driver(this);
  }

  /* -------------------------------------------------------------- queries */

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
  /** Mark progress (something changed for the better). */
  progress(): void {
    this.progressT = this.tick;
    this.dirty = true;
  }
  /** Re-ask the director now. */
  redecide(): void {
    this.dirty = true;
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
      case "block":
        if (e.state !== "hit") this.progress();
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
        if (e.kind === "player") this.say("player died");
        else this.dirty = true;
        break;
      case "boss":
        if (e.state !== "intro") this.progress();
        break;
      default:
        break;
    }
  }

  /* ----------------------------------------------------------------- run */

  /** Step once with this input (button presses are edges, as for a person). */
  step(input: InputFrame): void {
    const edge = Button.Attack | Button.Secondary | Button.Special | Button.Interact | Button.Item | Button.Jump | Button.Next | Button.Prev | Button.Reload;
    const b = (input.buttons & ~edge) | (input.buttons & edge & ~this.body.held);
    this.body.step({ ...input, buttons: b });
  }

  /**
   * Play until `done` holds, the game ends, the cap passes or the bot is stuck.
   * `cap` is in simulated seconds from now.
   */
  run(done: () => boolean, cap: number): OpenRunResult {
    const c0 = process.cpuUsage();
    const t0 = this.tick;
    const end = t0 + cap * 60;
    const deaths0 = this.state.stats.deaths;
    this.progressT = this.tick;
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
    if (stuck) res.stuck = stuck;
    if (error) res.error = error;
    return res;
  }

  stuckInfo(note: string): OpenStuck {
    const p = this.me();
    const a = this.area();
    const g = this.goal;
    const nav = this.nav();
    const what = g.kind === "stuck" ? `${g.why}${g.note ? ` (${g.note})` : ""}` : g.why;
    let extra = nav.lastNote && /^no progress|^time cap/.test(note) ? `; last route problem: ${nav.lastNote}` : "";
    if (/no walkable path|cannot reach|no progress/.test(note + extra) && "x" in g && g.area === a.id) {
      const why = crossingNote(this.spec, a, this.state, p.x, p.y, g.x, g.y);
      if (why) extra += `; ${why}`;
    }
    return { area: a.id, x: round1(p.x), y: round1(p.y), district: districtAt(a, p.x, p.y), objective: `${this.label}: ${what}`, note: note + extra };
  }

  /** One decision and at least one tick. Returns a reason to give up. */
  decideAndStep(): string | null {
    const st = this.state;
    switch (st.mode) {
      case "offer": {
        const q = st.open?.offer?.quest ?? "";
        const yes = this.accept(q);
        this.say(`offer ${q}: ${yes ? "accept" : "decline"}`);
        this.step({ ...NO_INPUT, ui: { type: yes ? "accept" : "decline" } });
        if (yes) this.progress();
        else this.failed.set(`offer:${q}`, this.tick);
        return null;
      }
      case "failed": {
        const f = st.open?.failed;
        this.say(`mission failed: ${f?.why ?? "?"}`);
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

  /** After a retry: forget routes and failures, so the stage is tried by another way. */
  private onRetry(): void {
    for (const n of this.navs.values()) n.invalidate();
    this.driver.onRetry();
    this.dirty = true;
  }

  private play(): string | null {
    const st = this.state;
    if (this.dirty || st.tick - this.decideT > 30) {
      const prev = goalKey(this.goal);
      const n = this.director(this);
      this.goal = n.goal;
      this.label = n.label;
      this.dirty = false;
      this.decideT = st.tick;
      const k = goalKey(this.goal);
      if (k !== prev) {
        this.say(`goal ${this.goal.kind}: ${this.goal.why}${this.goal.kind === "stuck" ? ` (${this.goal.note})` : ""}`);
        this.best = { key: k, d: Infinity };
        this.unreachableSince = -1;
      }
    }
    if (this.driving()) this.drove += 1 / 60;
    const g = this.goal;
    if (g.kind === "stuck") {
      if (this.stuckSince < 0) this.stuckSince = st.tick;
      if (st.tick - this.stuckSince > 8 * 60) return g.note || g.why;
      this.idle();
      return null;
    }
    this.stuckSince = -1;
    if (g.kind === "skill") {
      // A skill already stepped the sim inside the director call, or wants a quiet tick.
      this.idle();
      return null;
    }
    if (g.kind === "escape") {
      this.driver.escape();
      return null;
    }
    // Not in the goal's area: the next exit of the route there.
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
        return this.travel(x, y, Math.max(0.9, reach - 0.6), g.why, true);
      }
      case "smash": {
        const e = this.state.entities.find((x) => x.id === g.entity);
        const x = e?.x ?? g.x;
        const y = e?.y ?? g.y;
        const d = Math.hypot(p.x - x, p.y - y) - (e ? Math.max(e.w, e.h) / 2 : 0.5);
        const reach = Math.max(1, this.body.meleeReach() * 0.85);
        this.track(Math.hypot(p.x - x, p.y - y));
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
      case "hunt":
      case "boss": {
        const f = this.body.combat.update(null, { boss: g.kind === "boss" ? g.ref : undefined, huntRefs: g.kind === "hunt" ? g.refs : undefined, engageR: 14 });
        if (f.engaged && this.driving()) {
          this.driver.getOut();
          return null;
        }
        if (f.engaged && (f.dodging || f.dist < 3.2)) {
          this.progressT = Math.max(this.progressT, st.tick - 30 * 60);
          this.fight(f);
          return null;
        }
        const foe = this.body.combat.target;
        const tx = foe && foe.hp > 0 ? foe.x : g.x;
        const ty = foe && foe.hp > 0 ? foe.y : g.y;
        return this.travel(tx, ty, 1.2, g.why, f.engaged, f);
      }
    }
    return null;
  }

  /** Watch distance to the goal for progress. */
  private track(d: number): void {
    const k = goalKey(this.goal);
    if (this.best.key !== k) this.best = { key: k, d };
    else if (d < this.best.d - 1.5) {
      this.best.d = d;
      this.progressT = this.tick;
    }
  }

  /**
   * Go to (x, y) in the current area: by vehicle when the driver says it is worth it,
   * else on foot, fighting what gets in the way.
   */
  travel(x: number, y: number, r: number, why: string, feet: boolean, fight?: CombatOut): string | null {
    const p = this.me();
    this.track(Math.hypot(p.x - x, p.y - y));
    if (!feet && this.driver.wantsToDrive(x, y, r)) {
      const res = this.driver.driveTo(x, y, r);
      if (res === null) return null;
      // The driver could not help: walk.
    } else if (this.driving() && (feet || Math.hypot(p.x - x, p.y - y) < 6)) {
      this.driver.getOut();
      return null;
    }
    const f = fight ?? this.body.combat.update(null, {});
    if (f.engaged && (f.dodging || f.dist < 3.2)) {
      this.fight(f);
      return null;
    }
    const nav = this.nav();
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
      case "unreachable":
        return this.travelFailed(`${why}: ${res.note}`);
    }
  }

  private travelFailed(note: string): string | null {
    if (this.unreachableSince < 0) this.unreachableSince = this.tick;
    this.nav().lastNote = note;
    if (this.tick - this.unreachableSince > 6 * 60) {
      this.failed.set(goalKey(this.goal), this.tick);
      this.dirty = true;
    }
    if (this.tick - this.unreachableSince > 25 * 60) return `cannot reach the goal: ${note}`;
    this.idle();
    return null;
  }

  /** The centre of the next exit on the way to another area (gated exits only when open). */
  private exitToward(area: string): { x: number; y: number } | null {
    const route = this.body.know.route(this.state.areaId, area, (e) => !e.gate || this.body.brain.gateOpen({ kind: e.gate.kind, ref: e.gate.ref, n: e.gate.n }));
    const ex = route?.[0];
    return ex ? { x: ex.rect.x + ex.rect.w / 2, y: ex.rect.y + ex.rect.h / 2 } : null;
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

  /** Stand and defend. */
  idle(): void {
    const f = this.body.combat.update(null, {});
    if (f.engaged && this.driving()) {
      this.step(NO_INPUT);
      return;
    }
    if (f.engaged) this.fight(f);
    else this.step(NO_INPUT);
  }

  /** One tick of the fight the combat module chose (top view). */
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

  /** Walk straight (used by skills for the last step onto something). */
  walkTo(x: number, y: number): void {
    this.step(toward(this.me(), x, y));
  }
}

const round1 = (n: number) => Math.round(n * 10) / 10;
