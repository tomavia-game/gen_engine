import { ABILITIES, SCAR_STATES, regardOf, type GameSpec, type Regard, type ScarKind, type SimEvent, type SimState } from "@gen/spec";

export type Lane = "major" | "minor" | "hint" | "quest" | "bark";

export interface NoticeInput {
  key?: string;
  title: string;
  sub?: string;
  body?: string;
  tone?: "boss" | "ability" | "wave" | "good" | "default";
  about?: string;
  format?: "pickup";
  n?: number;
  item?: string;
  kind?: "objective" | "briefing" | "act";
  quest?: string;
  ms?: number;
  minMs?: number;
  replace?: boolean;
}

export interface Notice extends NoticeInput {
  id: number;
  lane: Lane;
  key: string;
  count: number;
  shownAt: number;
  until: number;
}

export interface LaneRule {
  visible: number;
  queue: number;
  base: number;
  perChar: number;
  max: number;
  min: number;
}

export function cardsWait(state: Pick<SimState, "mode" | "open">): boolean {
  return state.mode === "dialogue" || state.mode === "shop" || state.mode === "levelup" || !!state.open?.call;
}

export const LANES: Record<Lane, LaneRule> = {
  major: { visible: 1, queue: 4, base: 2200, perChar: 38, max: 5200, min: 1300 },
  quest: { visible: 1, queue: 4, base: 2600, perChar: 25, max: 4200, min: 1400 },
  minor: { visible: 3, queue: 6, base: 2600, perChar: 30, max: 5000, min: 1200 },
  hint: { visible: 1, queue: 3, base: 5200, perChar: 45, max: 9000, min: 2500 },
  bark: { visible: 1, queue: 1, base: 2400, perChar: 45, max: 5000, min: 1500 },
};

const LANE_IDS = Object.keys(LANES) as Lane[];

export const BRIEFING_MS = 9000;
const BRIEFING_COVERS_MS = 2000;
const FEELS: Record<Regard, string> = { hates: "hates you", cold: "does not trust you", even: "has no quarrel with you", warm: "likes you", loyal: "is on your side" };

type ShapeNews = Extract<SimEvent, { t: "shape" }>["what"];

export const SHAPE_NOTICE: Readonly<Record<ShapeNews, { lane: "major" | "minor"; title?: string; named?: boolean; tone: NonNullable<NoticeInput["tone"]>; once?: boolean }>> = {
  intel: { lane: "minor", tone: "good" },
  approach: { lane: "major", title: "Your way in", tone: "ability" },
  trouble: { lane: "major", title: "Trouble", tone: "boss", once: true },
  moment: { lane: "major", named: true, tone: "boss" },
  saved: { lane: "major", title: "In time", tone: "good" },
  round: { lane: "major", tone: "wave", once: true },
  clue: { lane: "minor", named: true, tone: "good" },
  accused: { lane: "major", title: "You named somebody", tone: "default" },
  raised: { lane: "minor", tone: "good" },
  razed: { lane: "minor", tone: "boss" },
  heart: { lane: "minor", tone: "boss", once: true },
};

function shapeName(spec: GameSpec, id: string): string {
  const s = spec.shape;
  const list = s?.kind === "clock" ? s.moments : s?.kind === "case" ? s.clues : [];
  return list.find((x) => x.id === id)?.name ?? "";
}

export function regardNews(name: string, n: number, because: string): Pick<NoticeInput, "title" | "sub"> {
  const feels = `${name} ${FEELS[regardOf(n)]}`;
  if (!because || because.startsWith(`${name} thinks `)) return { title: `${feels}.` };
  return because.startsWith(`${name} `) ? { title: because } : { title: because, sub: feels };
}

export const humanize = (id: string) => id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export function cardRank(n: Pick<Notice, "key" | "kind" | "tone">): number {
  if (n.key.startsWith("mission:") || n.tone === "good") return 3;
  if (n.kind || n.tone === "ability" || n.tone === "boss") return 2;
  return 1;
}

export class Notices {
  private shown: Record<Lane, Notice[]> = { major: [], quest: [], minor: [], hint: [], bark: [] };
  private queued: Record<Lane, Notice[]> = { major: [], quest: [], minor: [], hint: [], bark: [] };
  private seq = 0;
  private fns = new Set<() => void>();
  private pausedAt: number | null = null;
  private holds: Partial<Record<Lane, number>> = {};
  cardsHoldHints = false;
  rules: Record<Lane, LaneRule> = LANES;
  gate: ((lane: Lane, input: NoticeInput) => NoticeInput | null) | null = null;
  briefing = true;
  settleOnHold = false;
  private lastMode: SimState["mode"] | null = null;
  private briefedAt = -Infinity;
  version = 0;
  questFlash: Record<string, number> = {};
  bump: Record<string, number> = {};
  hurtAt = 0;
  endText = "";
  endTitle = "";

  constructor(private now: () => number) {}

  subscribe(fn: () => void): () => void {
    this.fns.add(fn);
    return () => this.fns.delete(fn);
  }

  private changed(): void {
    this.version++;
    for (const fn of [...this.fns]) fn();
  }

  visible(lane: Lane): readonly Notice[] {
    return this.shown[lane];
  }
  queuedCount(lane: Lane): number {
    return this.queued[lane].length;
  }

  private duration(lane: Lane, n: NoticeInput): number {
    if (n.ms) return n.ms;
    const r = this.rules[lane];
    const chars = (n.title?.length ?? 0) + (n.sub?.length ?? 0) + (n.body?.length ?? 0);
    return Math.min(r.max, r.base + chars * r.perChar);
  }

  private show(lane: Lane, n: Notice): void {
    const t = this.now();
    n.shownAt = t;
    n.until = t + this.duration(lane, n);
    this.shown[lane].push(n);
    if (lane === "major") this.syncHintHold();
  }

  private hold(lane: Lane, held: boolean): void {
    const t = this.now();
    const at = this.holds[lane];
    if (held && at === undefined) {
      this.holds[lane] = t;
      if (this.settleOnHold) this.settle(lane, t);
    } else if (!held && at !== undefined) {
      const d = t - at;
      delete this.holds[lane];
      for (const n of this.shown[lane]) {
        n.until += d;
        n.shownAt += d;
      }
      this.promote(lane);
      this.changed();
    }
  }

  private settle(lane: Lane, t: number): void {
    const rule = this.rules[lane];
    const stay: Notice[] = [];
    const back: Notice[] = [];
    for (const n of this.shown[lane]) {
      if (n.kind === "briefing") stay.push(n);
      else if (t - n.shownAt < (n.minMs ?? rule.min)) back.push(n);
    }
    if (stay.length === this.shown[lane].length) return;
    this.shown[lane] = stay;
    this.queued[lane].unshift(...back);
    this.changed();
  }

  private syncHintHold(): void {
    if (this.cardsHoldHints) this.hold("hint", this.shown.major.length > 0);
  }

  laneHeld(lane: Lane): boolean {
    return this.isHeld(lane);
  }

  get teachingBusy(): boolean {
    return (this.shown.major.length > 0 && !this.isHeld("major")) || (this.shown.hint.length > 0 && !this.isHeld("hint"));
  }

  push(lane: Lane, offered: NoticeInput): void {
    if (!offered.title) return;
    const input = this.gate ? this.gate(lane, offered) : offered;
    if (!input || !input.title) return;
    const key = input.key ?? `${lane}:${input.title}:${input.sub ?? ""}`;
    const add = input.n ?? 1;
    const rule = this.rules[lane];
    const t = this.now();
    const live = input.replace ? undefined : this.shown[lane].find((x) => x.key === key);
    if (live) {
      live.count += add;
      live.until = Math.max(live.until, t + Math.min(rule.base, 1800));
      this.changed();
      return;
    }
    const waiting = this.queued[lane].find((x) => x.key === key);
    if (waiting) {
      if (input.replace) Object.assign(waiting, input, { key });
      else waiting.count += add;
      this.changed();
      return;
    }
    const notice: Notice = { ...input, id: ++this.seq, lane, key, count: add, shownAt: 0, until: 0 };
    if (lane === "bark") {
      this.shown.bark = [];
      this.show(lane, notice);
    } else if (this.shown[lane].length < rule.visible && this.queued[lane].length === 0 && !this.isHeld(lane)) {
      this.show(lane, notice);
    } else {
      this.queued[lane].push(notice);
      if (this.queued[lane].length > rule.queue) {
        const q = this.queued[lane];
        const low = lane === "major" ? Math.min(...q.map(cardRank)) : 0;
        q.splice(lane === "major" ? q.findIndex((n) => cardRank(n) === low) : 0, 1);
      }
      if (!this.isHeld(lane)) for (const s of this.shown[lane]) s.until = Math.min(s.until, Math.max(t, s.shownAt + (s.minMs ?? rule.min)));
    }
    this.changed();
  }

  dismiss(id: number): void {
    for (const lane of LANE_IDS) {
      const i = this.shown[lane].findIndex((x) => x.id === id);
      if (i >= 0) {
        this.shown[lane].splice(i, 1);
        this.promote(lane);
        if (lane === "major") this.syncHintHold();
        this.changed();
        return;
      }
    }
  }

  withdraw(lane: Lane, key: string): void {
    const live = this.shown[lane].find((x) => x.key === key);
    if (live) {
      this.dismiss(live.id);
      return;
    }
    const i = this.queued[lane].findIndex((x) => x.key === key);
    if (i >= 0) {
      this.queued[lane].splice(i, 1);
      this.changed();
    }
  }

  dismissSeenBriefing(): boolean {
    if (this.held) return false;
    const brief = this.shown.major.find((n) => n.kind === "briefing");
    if (!brief) return false;
    this.dismiss(brief.id);
    return true;
  }

  private promote(lane: Lane): boolean {
    if (this.isHeld(lane)) return false;
    let moved = false;
    while (this.shown[lane].length < this.rules[lane].visible && this.queued[lane].length > 0) {
      this.show(lane, this.queued[lane].shift()!);
      moved = true;
    }
    if (moved && this.queued[lane].length > 0) {
      for (const s of this.shown[lane]) s.until = Math.min(s.until, s.shownAt + (s.minMs ?? this.rules[lane].min));
    }
    return moved;
  }

  private isHeld(lane: Lane): boolean {
    return this.holds[lane] !== undefined;
  }

  setHeld(held: boolean): void {
    this.hold("major", held);
  }

  get held(): boolean {
    return this.isHeld("major");
  }

  tick(): boolean {
    if (this.pausedAt !== null) return false;
    const t = this.now();
    let dirty = false;
    for (const lane of LANE_IDS) {
      if (this.isHeld(lane)) continue;
      const before = this.shown[lane].length;
      this.shown[lane] = this.shown[lane].filter((x) => x.until > t);
      if (this.shown[lane].length !== before) dirty = true;
      if (this.promote(lane)) dirty = true;
    }
    if (dirty) this.syncHintHold();
    if (dirty) this.changed();
    return dirty;
  }

  nextDeadline(): number | null {
    if (this.pausedAt !== null) return null;
    let next: number | null = null;
    for (const lane of LANE_IDS) if (!this.isHeld(lane)) for (const n of this.shown[lane]) if (next === null || n.until < next) next = n.until;
    return next;
  }

  setPaused(paused: boolean): void {
    const t = this.now();
    if (paused && this.pausedAt === null) {
      this.pausedAt = t;
    } else if (!paused && this.pausedAt !== null) {
      const d = t - this.pausedAt;
      this.pausedAt = null;
      for (const lane of LANE_IDS) for (const n of this.shown[lane]) n.until += d;
      this.changed();
    }
  }

  clear(): void {
    for (const lane of LANE_IDS) {
      this.shown[lane] = [];
      this.queued[lane] = [];
    }
    delete this.holds.hint;
    this.briefedAt = -Infinity;
    this.changed();
  }

  observe(state: Pick<SimState, "mode" | "open">): void {
    const prev = this.lastMode;
    const mode = state.mode;
    this.lastMode = mode;
    this.setHeld(cardsWait(state));
    if (mode === "title") this.briefedAt = -Infinity;
    if (mode === "playing" && (prev === "title" || prev === "intro") && this.briefing) this.brief();
  }

  brief(): void {
    this.briefedAt = this.now();
    const live = this.shown.major.find((x) => x.kind === "briefing") ?? this.queued.major.find((x) => x.kind === "briefing");
    if (live) return;
    const n: Notice = {
      title: "Your goal", kind: "briefing", ms: BRIEFING_MS, minMs: BRIEFING_MS * 0.6,
      id: ++this.seq, lane: "major", key: "briefing", count: 1, shownAt: 0, until: 0,
    };
    if (this.shown.major.length === 0 && !this.isHeld("major")) this.show("major", n);
    else this.queued.major.unshift(n);
    this.changed();
  }

  handle(events: readonly SimEvent[], spec: GameSpec): void {
    const t = this.now();
    for (const e of events) {
      switch (e.t) {
        case "toast":
          this.push("minor", { title: e.text });
          break;
        case "banner":
          this.push("major", { title: e.text, sub: e.sub || undefined });
          break;
        case "hint":
          this.push("hint", { key: `hint:${e.text}`, title: e.text, about: e.about });
          break;
        case "quest": {
          const q = spec.quests.find((x) => x.id === e.quest);
          const title = q?.title ?? humanize(e.quest);
          this.questFlash[e.quest] = t;
          if (e.state === "started" && t - this.briefedAt < BRIEFING_COVERS_MS && (q?.main ?? true)) break;
          const done = e.state === "done";
          const text = (e.text || "").trim();
          this.push("major", {
            key: `quest:${e.quest}`,
            replace: true,
            kind: "objective",
            quest: e.quest,
            sub: done ? "Objective complete" : "New objective",
            title: text || title,
            body: text && text !== title ? title : undefined,
            tone: done ? "good" : "default",
            minMs: LANES.major.min * 2,
          });
          break;
        }
        case "ability": {
          const hint = spec.text.hints.find((h) => h.about === e.ability)?.text;
          const desc = (ABILITIES as Record<string, { desc: string }>)[e.ability]?.desc;
          this.push("major", { title: humanize(e.ability), sub: "New ability", body: hint ?? desc, tone: "ability", about: e.ability });
          break;
        }
        case "boss": {
          const b = spec.bosses.find((x) => x.id === e.ref);
          const name = b?.name ?? humanize(e.ref);
          if (e.state === "intro") {
            this.push("major", { title: name, sub: b?.title || "Boss", body: b?.intro || undefined, tone: "boss" });
            const first = b?.phases[0]?.bark;
            if (first && first !== b?.intro) this.push("bark", { title: first });
          } else if (e.state === "phase") {
            if (e.bark) this.push("bark", { title: e.bark });
          } else {
            this.push("major", { title: name, sub: "Defeated", tone: "good" });
            if (b?.defeat) this.push("bark", { title: b.defeat });
          }
          break;
        }
        case "wave":
          if (e.state === "start") this.push("major", { title: e.of ? `Wave ${e.n} of ${e.of}` : `Wave ${e.n}`, tone: "wave" });
          else this.push("minor", { title: `Wave ${e.n} cleared`, tone: "good" });
          break;
        case "remember":
          this.push("minor", { key: `remember:${e.npc}`, replace: true, ...regardNews(e.name, e.n, e.because), tone: e.n > 0 ? "good" : "default" });
          break;
        case "scar": {
          const place = spec.regions.find((r) => r.id === e.region)?.name ?? "";
          const state = SCAR_STATES[e.kind as ScarKind];
          this.push("major", { key: `scar:${e.id}`, title: place || state, sub: e.text || state });
          break;
        }
        case "checkpoint":
          this.push("minor", { key: "checkpoint", title: "Checkpoint reached", tone: "good" });
          break;
        case "pickup": {
          const item = spec.items.find((x) => x.id === e.item);
          this.bump[e.item] = t;
          if (item && (item.kind === "currency" || item.kind === "collectible" || item.kind === "ability")) break;
          this.push("minor", { key: `pickup:${e.item}`, title: item?.name ?? humanize(e.item), format: "pickup", n: Math.max(1, e.n), item: e.item });
          break;
        }
        case "upgrade": {
          const u = spec.upgrades.find((x) => x.id === e.id);
          this.push("minor", { title: u?.name ?? humanize(e.id), sub: "Upgrade", tone: "good" });
          break;
        }
        case "player_hurt":
          this.hurtAt = t;
          this.version++;
          break;
        case "shape": {
          const said = SHAPE_NOTICE[e.what];
          const title = said.title ?? (said.named ? shapeName(spec, e.id) : "");
          const text = e.what === "clue" && title ? "New clue" : e.text;
          if (title || text) this.push(said.lane, { key: said.once ? `shape:${e.what}` : `shape:${e.what}:${e.id}`, title: title || text, ...(title && text ? (said.lane === "major" ? { body: text } : { sub: text }) : {}), tone: said.tone });
          break;
        }
        case "end":
          this.endText = e.text;
          this.endTitle = e.title ?? "";
          break;
        default:
          break;
      }
    }
    if (events.length) this.changed();
  }
}
