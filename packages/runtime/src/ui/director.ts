import {
  ABILITIES, MESSAGE_POLICY, TICK_HZ, splitSentences, textStyleOf,
  type GameSpec, type MessagePolicy, type ObjectiveTarget, type QuestView, type SimEvent, type SimState, type TextDensity,
} from "@gen/spec";
import { LANES, Notices, type Lane, type Notice, type NoticeInput } from "./notices";
import { activeQuests, goalText, introLines, mainQuest, nextStep, questLine } from "./objectives";
import { activeMission } from "./open/missions";
import { handleOpenEvents, looksPlural, saidByCards } from "./open/status";
import { withArticle } from "./open/crafting";

export type MessageRank = "critical" | "objective" | "feedback" | "instruction" | "ambient";

export interface TrackerText {
  quest: string;
  title: string;
  line: string;
  next: string;
  why: string;
  how: string;
  then: string;
  progress: { n: number; of: number } | null;
  count: { n: number; of: number } | null;
  main: boolean;
  detour: boolean;
  tips: boolean;
  fails: string[];
  timeLeft?: number;
  target: ObjectiveTarget | null;
}

export interface LessonText {
  about: string;
  text: string;
  step: number;
  of: number;
}

export interface ScreenText {
  density: TextDensity;
  tracker: TrackerText | null;
  side: TrackerText[];
  card: Notice | null;
  toasts: readonly Notice[];
  hint: Notice | null;
  bark: Notice | null;
  lesson: LessonText | null;
  event: string | null;
  stall: 0 | 1 | 2;
  pulse: boolean;
  intro: string[];
  job: string | null;
}

export interface SummaryText {
  goal: string;
  next: { text: string; why: string; then: string } | null;
  quests: { id: string; title: string; line: string; main: boolean; progress: { n: number; of: number } | null }[];
}

export interface OpeningText {
  goal: string;
  first: string;
  intro: string[];
}

const EVENT_LINE: Record<string, (text: string) => string> = {
  trader: (t) => {
    const m = /selling (.+?), which/.exec(t);
    return m ? `A trader nearby sells ${looksPlural(m[1]!) ? m[1] : withArticle(m[1]!)}.` : "There is a trader nearby.";
  },
  mugging: () => "Someone nearby is being robbed.",
  ambush: (t) => {
    const m = /^(.+?) are closing in/.exec(t);
    return m ? `${m[1]} are closing in.` : "You are being ambushed.";
  },
  stranded: (t) => (/^Take them to/.test(t) ? `${t.split(/[,.]/)[0]!}.` : "Someone nearby needs a ride."),
  supply_drop: () => "A supply crate has landed nearby.",
};

export function eventLine(density: TextDensity, ev: { kind: string; text: string }): string {
  if (density === "full") return ev.text;
  return EVENT_LINE[ev.kind]?.(ev.text) ?? splitSentences(ev.text)[0] ?? ev.text;
}

export interface LearnedStore {
  has(about: string): boolean;
  add(about: string): void;
}

export interface DirectorInit {
  spec: GameSpec;
  now: () => number;
  learned?: LearnedStore;
  density?: TextDensity;
  notices?: Notices;
}

export interface DirectorStats {
  offered: number;
  shown: number;
  dropped: Record<string, number>;
}

export function memoryLearned(): LearnedStore {
  const seen = new Set<string>();
  return { has: (a) => seen.has(a), add: (a) => void seen.add(a) };
}

export function browserLearned(spec: GameSpec, storage: Pick<Storage, "getItem" | "setItem"> | undefined = typeof localStorage === "undefined" ? undefined : localStorage): LearnedStore {
  const mem = memoryLearned();
  if (!storage) return mem;
  const key = `gx.learned.${spec.meta.title}:${spec.meta.seed}`;
  try {
    for (const a of JSON.parse(storage.getItem(key) ?? "[]") as string[]) mem.add(a);
  } catch {
    return mem;
  }
  const all: string[] = [];
  return {
    has: (a) => mem.has(a),
    add: (a) => {
      if (mem.has(a)) return;
      mem.add(a);
      all.push(a);
      try {
        const prior = JSON.parse(storage.getItem(key) ?? "[]") as string[];
        storage.setItem(key, JSON.stringify([...new Set([...prior, ...all])]));
      } catch {
        return;
      }
    },
  };
}

const LESSON_ABOUT = new Set(["move", "jump", "attack", "secondary", "special", "item", ...Object.keys(ABILITIES)]);
const isLesson = (about: string) => LESSON_ABOUT.has(about) || about.startsWith("weapon:");

const FX_FOR: Record<string, string> = {
  jump: "jump", dash: "dash", sprint: "dash", double_jump: "double_jump", wall_jump: "wall_jump", ground_pound: "ground_pound", stomp: "bounce",
};

const BUSY_SECONDS = 4;
const SHOWN_FAIL = /^(Finish before the time runs out|Do not get knocked out( or arrested)?)$/;
const LESSON_READ = 3;
const LESSON_SHOWN = 10;
const START_QUIET_SECONDS = 2;
const PICKUP_COST = 1 / 3;
const DEBT = -3;
const CLOSER = 0.97;

interface HeldHint {
  about: string;
  text: string;
  key: string;
  at: number;
  shown: boolean;
}

export function rankOf(lane: Lane, n: NoticeInput, key: string): MessageRank {
  if (lane === "bark") return "ambient";
  if (lane === "hint") return "instruction";
  if (n.tone === "boss" || n.kind === "act" || key === "busted" || key.startsWith("scar:") || key.startsWith("mission:")) return "critical";
  if (n.kind === "objective" || n.kind === "briefing" || n.tone === "ability" || n.tone === "wave") return "objective";
  return "feedback";
}

type Count = { n: number; of: number } | null;
const questCount = (q: QuestView | null): Count => (q && q.goal > 1 ? { n: Math.min(q.progress, q.goal), of: q.goal } : null);
const withoutCount = (line: string, p: Count): string => (p ? line.replace(` (${p.n} of ${p.of})`, "").replace(` (${p.n} so far)`, "") : line);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export class Director {
  readonly notices: Notices;
  readonly policy: MessagePolicy;
  readonly density: TextDensity;
  readonly stats: DirectorStats = { offered: 0, shown: 0, dropped: {} };
  private readonly spec: GameSpec;
  private readonly now: () => number;
  private readonly learned: LearnedStore;
  private readonly regions: Set<string>;
  private readonly missions: Set<string>;
  private tokens: number;
  private tokenT = 0;
  private lastT = -1;
  private startT = 0;
  private passing = false;
  private readonly seen = new Map<string, number>();
  private readonly held: HeldHint[] = [];
  private stallKey = "";
  private best = Infinity;
  private area = "";
  private progressT = 0;
  private busyT = -Infinity;
  private level: 0 | 1 | 2 = 0;
  private stallLine = "";
  private lessonAbout = "";
  private lessonT = 0;
  private lessonOn = false;
  private readonly lessonSeen = new Map<string, number>();
  private readonly lessonCut = new Set<string>();
  private readonly practised = new Set<string>();

  constructor(init: DirectorInit) {
    this.spec = init.spec;
    this.now = init.now;
    this.learned = init.learned ?? memoryLearned();
    this.density = init.density ?? textStyleOf(init.spec).density;
    this.policy = MESSAGE_POLICY[this.density];
    this.regions = new Set(init.spec.regions.map((r) => r.name));
    this.missions = new Set(init.spec.quests.filter((q) => q.mission).map((q) => q.id));
    this.tokens = Number.isFinite(this.policy.burst) ? this.policy.burst : 0;
    this.notices = init.notices ?? new Notices(init.now);
    if (!init.notices) this.notices.cardsHoldHints = !!init.spec.open || !this.full;
    if (!this.full) {
      this.notices.briefing = this.policy.briefing;
      this.notices.settleOnHold = true;
      this.notices.rules = { ...LANES, minor: { ...LANES.minor, visible: this.policy.toasts } };
      this.notices.gate = (lane, input) => this.admit(lane, input);
    }
  }

  private get full(): boolean {
    return this.density === "full";
  }

  private drop(why: string): null {
    this.stats.dropped[why] = (this.stats.dropped[why] ?? 0) + 1;
    return null;
  }

  private spend(n: number): void {
    this.tokens = Math.max(DEBT, this.tokens - n);
  }

  private admit(lane: Lane, input: NoticeInput): NoticeInput | null {
    this.stats.offered++;
    const key = input.key ?? `${lane}:${input.title}:${input.sub ?? ""}`;
    if (this.passing || this.notices.visible(lane).some((x) => x.key === key)) {
      this.stats.shown++;
      return input;
    }
    const rank = rankOf(lane, input, key);
    if (rank === "ambient" && !this.policy.ambient) return this.drop("ambient");
    if (lane === "bark") {
      this.stats.shown++;
      return input;
    }
    const counts = rank === "feedback" && input.format !== "pickup" && !key.startsWith("race:") && key !== "checkpoint";
    const repeatKey = `${lane}:${norm(input.title)}`;
    if (counts && (this.seen.get(repeatKey) ?? 0) >= this.policy.repeat) return this.drop("repeat");
    if (rank === "feedback") {
      const cost = input.format === "pickup" ? PICKUP_COST : 1;
      if (this.tokens < cost) return this.drop("budget");
      this.spend(cost);
    } else if (rank === "ambient") {
      if (this.tokens < 2) return this.drop("budget");
      this.spend(1);
    } else if (rank !== "instruction") {
      this.spend(1);
    }
    if (counts) this.seen.set(repeatKey, (this.seen.get(repeatKey) ?? 0) + 1);
    this.stats.shown++;
    return input;
  }

  private own(lane: Lane, input: NoticeInput): void {
    this.passing = true;
    try {
      this.notices.push(lane, input);
    } finally {
      this.passing = false;
    }
  }

  private reset(t: number): void {
    this.tokens = Number.isFinite(this.policy.burst) ? this.policy.burst : 0;
    this.tokenT = t;
    this.startT = t;
    this.held.length = 0;
    this.seen.clear();
    this.stallKey = "";
    this.best = Infinity;
    this.progressT = t;
    this.busyT = -Infinity;
    this.level = 0;
    this.lessonAbout = "";
    this.lessonOn = false;
    this.lessonSeen.clear();
    this.lessonCut.clear();
    this.practised.clear();
  }

  step(state: SimState, events: readonly SimEvent[], now: number = this.now()): void {
    const t = state.tick / TICK_HZ;
    if (t < this.lastT || this.lastT < 0 || state.mode === "title") this.reset(t);
    const dt = Math.max(0, t - Math.max(this.lastT, this.startT));
    this.lastT = t;
    this.notices.observe(state);
    if (this.full) {
      if (events.length) this.notices.handle(saidByCards(events, this.spec), this.spec);
      if (events.length) handleOpenEvents(this.notices, events, this.spec, now, state);
      return;
    }
    if (Number.isFinite(this.policy.perMinute)) {
      this.tokens = Math.min(this.policy.burst, this.tokens + ((t - this.tokenT) * this.policy.perMinute) / 60);
      this.tokenT = t;
    }
    const kept = events.length ? this.filter(state, events, t, now) : events;
    if (kept.length) this.notices.handle(kept, this.spec);
    if (kept.length) handleOpenEvents(this.notices, kept, this.spec, now, state, true);
    this.hints(state, events, t);
    this.stall(state, events, t, dt);
    this.lessons(state, events, t, dt);
  }

  private filter(state: SimState, events: readonly SimEvent[], t: number, now: number): SimEvent[] {
    const out: SimEvent[] = [];
    const checkpoint = events.some((e) => e.t === "checkpoint");
    for (const e of saidByCards(events, this.spec)) {
      if (e.t === "toast" && checkpoint && e.text === "Game saved") continue;
      if (e.t === "quest") {
        this.notices.questFlash[e.quest] = now;
        const card = this.questCard(state, e, t);
        if (card) this.notices.push("major", card);
        continue;
      }
      if (e.t === "banner" && !this.policy.bannerLine && this.regions.has(e.text)) {
        out.push({ ...e, sub: "" });
        continue;
      }
      if (e.t === "hint" && e.about === "guide") continue;
      if (e.t === "hint" && isLesson(e.about)) {
        this.hold(e.about, e.text, t);
        continue;
      }
      out.push(e);
    }
    return out;
  }

  private questCard(state: SimState, e: Extract<SimEvent, { t: "quest" }>, t: number): NoticeInput | null {
    if (this.policy.cards === "none" || e.state === "advanced") return null;
    const q = this.spec.quests.find((x) => x.id === e.quest);
    const title = q?.title ?? state.quests.find((x) => x.id === e.quest)?.title ?? "";
    if (!title) return null;
    if (this.missions.has(e.quest)) return null;
    if (e.state === "started" && (q?.main ?? true) && t - this.startT < START_QUIET_SECONDS) return null;
    const done = e.state === "done";
    return {
      key: `quest:${e.quest}`, replace: true, kind: "objective", quest: e.quest, title,
      sub: done ? "Objective complete" : "New objective", tone: done ? "good" : "default", minMs: LANES.major.min * 2,
    };
  }

  private hold(about: string, text: string, t: number): void {
    if (!text || this.learned.has(`hint:${about}`) || this.held.some((h) => h.about === about)) return;
    this.held.push({ about, text, key: `hint:${text}`, at: t, shown: false });
  }

  private acted(state: SimState, events: readonly SimEvent[]): Set<string> {
    const me = state.player.entity;
    const out = new Set<string>();
    const body = state.entities.find((x) => x.id === me);
    if (body && state.mode === "playing" && (Math.abs(body.vx) > 0.01 || Math.abs(body.vy) > 0.01)) out.add("move");
    for (const e of events) {
      if (e.t === "move_fx" && e.id === me) out.add(`fx:${e.fx}`);
      else if (e.t === "attack" && e.id === me) out.add("attack").add(`weapon:${e.weapon}`);
      else if (e.t === "shoot" && e.id === me) out.add("attack");
    }
    return out;
  }

  private did(about: string, acts: Set<string>, state: SimState): boolean {
    if (about === "move") return acts.has("move");
    if (about === "attack" || about === "secondary" || about === "special") {
      const w = state.player.weapons[about === "attack" ? "primary" : about];
      return acts.has(`weapon:${w}`) || (about === "attack" && acts.has("attack"));
    }
    if (about.startsWith("weapon:")) return acts.has(about);
    const fx = FX_FOR[about];
    return fx ? acts.has(`fx:${fx}`) : false;
  }

  private hints(state: SimState, events: readonly SimEvent[], t: number): void {
    if (!this.held.length) return;
    const acts = this.acted(state, events);
    for (let i = this.held.length - 1; i >= 0; i--) {
      const h = this.held[i]!;
      if (this.did(h.about, acts, state)) {
        this.learned.add(`hint:${h.about}`);
        if (h.shown) this.notices.withdraw("hint", h.key);
        this.held.splice(i, 1);
      } else if (h.shown && !this.notices.visible("hint").some((x) => x.key === h.key) && this.notices.queuedCount("hint") === 0) {
        this.held.splice(i, 1);
      }
    }
    if (state.mode !== "playing" || this.instructing()) return;
    const due = this.held.find((h) => !h.shown && t - h.at >= this.policy.hintDelay);
    if (!due) return;
    due.shown = true;
    this.own("hint", { key: due.key, title: due.text, about: due.about });
  }

  private instructing(): boolean {
    const card = this.notices.visible("major")[0];
    const teaching = !!card && (card.kind === "briefing" || card.kind === "objective" || card.tone === "ability");
    return teaching || this.notices.visible("hint").length > 0 || this.notices.queuedCount("hint") > 0;
  }

  private lessons(state: SimState, events: readonly SimEvent[], t: number, dt: number): void {
    for (const e of events) {
      if (e.t === "lesson" && e.state === "done") this.learned.add(`lesson:${e.about}`);
      else if (e.t === "block" && e.state === "mined") this.practised.add("gather");
      else if (e.t === "block" && e.state === "placed") this.practised.add("build");
      else if (e.t === "craft") this.practised.add("craft");
      else if (e.t === "dialogue" && e.state === "open") this.practised.add("interact");
      else if (e.t === "wanted" && e.level === 0 && e.from > 0) this.practised.add("wanted");
    }
    if (state.open?.vehicle) this.practised.add("drive").add("interact");
    if (state.open?.menu === "map") this.practised.add("map");
    const body = state.entities.find((x) => x.id === state.player.entity);
    if (body && state.mode === "playing" && (Math.abs(body.vx) > 0.01 || Math.abs(body.vy) > 0.01)) this.practised.add("move");
    const about = state.open?.tutorial?.about ?? "";
    if (about !== this.lessonAbout) {
      this.lessonAbout = about;
      this.lessonT = t;
    }
    if (about && this.practised.has(about)) this.learned.add(`lesson:${about}`);
    const seen = this.lessonSeen.get(about) ?? 0;
    const open = !!about && state.mode === "playing" && !this.lessonCut.has(about) && !this.learned.has(`lesson:${about}`)
      && t - this.lessonT >= this.policy.hintDelay && (this.policy.ambient || this.level >= 1);
    const on = open && !this.instructing();
    if (this.lessonOn && open && !on && seen >= LESSON_READ) this.lessonCut.add(about);
    if (on) {
      this.lessonSeen.set(about, seen + dt);
      if (seen + dt >= LESSON_SHOWN) this.lessonCut.add(about);
    }
    this.lessonOn = on;
  }

  private stall(state: SimState, events: readonly SimEvent[], t: number, dt: number): void {
    const g = state.guide;
    const key = `${g?.instruction ?? ""}|${g?.target?.label ?? ""}`;
    const me = state.entities.find((x) => x.id === state.player.entity);
    const target = g?.target && g.target.area === state.areaId ? g.target : null;
    const d = me && target ? Math.hypot(me.x - target.x, me.y - target.y) : Infinity;
    for (const e of events) if (e.t === "player_hurt" || (e.t === "hit" && e.source === state.player.entity)) this.busyT = t;
    const frozen = state.mode !== "playing" || !!state.boss || !!state.wave || t - this.busyT < BUSY_SECONDS;
    const moved = key !== this.stallKey || state.areaId !== this.area || d < this.best * CLOSER - 0.01;
    if (moved) {
      if (this.stallLine) this.notices.withdraw("hint", this.stallLine);
      this.stallLine = "";
      this.stallKey = key;
      this.area = state.areaId;
      this.best = d;
      this.progressT = t;
    } else if (frozen) {
      this.progressT += dt;
    }
    const idle = t - this.progressT;
    this.level = idle >= this.policy.stall.line ? 2 : idle >= this.policy.stall.pulse ? 1 : 0;
    if (this.level < 2 || frozen || this.instructing() || this.lessonShown(state, t)) return;
    const text = this.stallText(state);
    this.progressT = t - this.policy.stall.pulse;
    if (!text) return;
    this.stallLine = `stall:${key}`;
    this.own("hint", { key: this.stallLine, title: text });
  }

  get pulsing(): boolean {
    return this.level >= 1 || this.lineUp();
  }

  private lineUp(): boolean {
    return !!this.stallLine && this.notices.visible("hint").some((x) => x.key === this.stallLine);
  }

  private stallText(state: SimState): string {
    const g = state.guide;
    if (!g) return "";
    const how = (g.how ?? "").trim();
    if (how) return how;
    const full = g.instruction.trim();
    const brief = (g.brief ?? "").trim();
    const line = brief && norm(brief) !== norm(full) ? full : "";
    return [g.reason.trim(), line].filter(Boolean).join(" ");
  }

  private lessonShown(state: SimState, t: number): boolean {
    const l = state.open?.tutorial;
    if (!l || state.mode !== "playing") return false;
    if (this.full) return !this.notices.teachingBusy;
    return this.lessonOn && l.about === this.lessonAbout && t >= this.lessonT;
  }

  private trackerOf(state: SimState, q: QuestView | null, primary: boolean): TrackerText | null {
    const step = primary ? nextStep(state, q) : null;
    if (!q && !step) return null;
    const g = primary ? state.guide : null;
    const p = this.policy.tracker;
    const wide = p.where === "always" || (primary && this.lineUp());
    const detour = !!step?.detour;
    const stepLine = step ? (wide ? step.instruction : (g?.brief ?? "").trim() || step.instruction) : "";
    const questText = q ? (wide ? questLine(q) : (q.brief ?? "").trim() || questLine(q)) : "";
    const both = this.full && detour;
    const own = questCount(q);
    const progress = g?.progress && g.progress.of > 1 ? g.progress : own;
    const beside = own && progress && own.n === progress.n && own.of === progress.of ? own : null;
    return {
      quest: q?.id ?? "",
      title: q && p.title ? q.title : "",
      line: withoutCount(q && (both || !detour) ? questText : stepLine, beside),
      next: both ? step!.instruction : "",
      why: step && (this.full || this.level >= 1 || !q || this.spec.meta.guidance === "goal") ? step.reason : "",
      how: p.how === "always" ? (g?.how ?? "").trim() : "",
      then: p.then ? (g?.after?.find((x) => x.trim()) ?? "").trim() : "",
      progress,
      count: g?.progress && g.progress.of > 1 ? g.progress : null,
      main: q ? q.main : true,
      detour,
      tips: this.full || this.lineUp(),
      fails: this.full ? q?.fails ?? [] : (q?.fails ?? []).filter((f) => !SHOWN_FAIL.test(f)),
      ...(q?.timeLeft !== undefined ? { timeLeft: q.timeLeft } : {}),
      target: step?.target ?? q?.target ?? null,
    };
  }

  screen(state: SimState): ScreenText {
    const n = this.notices;
    const t = state.tick / TICK_HZ;
    const primary = (state.open ? activeMission(state) : null) ?? mainQuest(state);
    const sides = activeQuests(state.quests, n.questFlash).filter((q) => q !== primary && !q.main).slice(0, this.policy.tracker.side);
    const l = state.open?.tutorial;
    return {
      density: this.density,
      tracker: this.trackerOf(state, primary, true),
      side: sides.map((q) => this.trackerOf(state, q, false)!).filter(Boolean),
      card: n.held ? null : n.visible("major")[0] ?? null,
      toasts: n.visible("minor"),
      hint: n.laneHeld("hint") ? null : n.visible("hint")[0] ?? null,
      bark: n.visible("bark")[0] ?? null,
      lesson: l && this.lessonShown(state, t) ? { about: l.about, text: l.text, step: l.step, of: this.full ? l.of : 0 } : null,
      event: state.open?.event ? eventLine(this.density, state.open.event) : null,
      stall: this.lineUp() ? 2 : this.level,
      pulse: this.pulsing,
      intro: introLines(this.spec, this.policy.introLines),
      job: state.open?.job && state.open.job.state !== "offer" ? state.open.job.instruction : null,
    };
  }

  summary(state: SimState): SummaryText {
    const step = nextStep(state);
    const quests = activeQuests(state.quests, this.notices.questFlash).filter((q) => !(q.main && step && !step.detour));
    return {
      goal: goalText(this.spec),
      next: step ? { text: step.instruction, why: step.reason, then: state.guide?.after?.find((x) => x.trim()) ?? "" } : null,
      quests: quests.map((q) => {
        const progress = questCount(q);
        return { id: q.id, title: q.title, line: withoutCount(questLine(q), progress), main: q.main, progress };
      }),
    };
  }

  opening(state?: SimState): OpeningText {
    return { goal: goalText(this.spec), first: state && this.spec.meta.guidance !== "goal" ? nextStep(state)?.instruction ?? "" : "", intro: introLines(this.spec) };
  }
}
