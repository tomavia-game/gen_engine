/**
 * Transient HUD messages: banners, toasts, hints, quest notes and boss barks.
 *
 * Each kind has its own lane with a fixed number of visible slots and a
 * bounded queue, so a burst of events never stacks into an unreadable pile:
 * repeats merge (x3), a backlog shortens what is showing to a readable
 * minimum, and the oldest queued entries are dropped first. Display time
 * grows with text length. Pure logic with an injected clock, so it is tested
 * without React.
 *
 * Cards (banners, objective changes, the opening briefing) share the "major"
 * lane, so they queue one after another instead of stacking in the middle of
 * the screen. The lane is held while a dialogue, shop or level-up panel covers
 * play: a card that arrives during a conversation waits until it closes.
 *
 * Open worlds (#29) add one rule for a calm first minute: one teaching or
 * announcement overlay at a time, most important first. The act banner is a card
 * in the major lane (kind "act"), so it queues behind the goal card, and the hint
 * lane is held while a card is up (`cardsHoldHints`); the opening lesson waits for
 * both (`teachingBusy`).
 */
import { ABILITIES, type GameSpec, type SimEvent, type SimState } from "@gen/spec";

export type Lane = "major" | "minor" | "hint" | "quest" | "bark";

export interface NoticeInput {
  /** Merge key: a new notice with the key of a visible or queued one bumps its count instead. */
  key?: string;
  title: string;
  sub?: string;
  body?: string;
  tone?: "boss" | "ability" | "wave" | "good" | "default";
  /** Hints: what the hint teaches (an action or ability), for the button glyph. */
  about?: string;
  /** "pickup" renders as "+N title". */
  format?: "pickup";
  /** Amount to add on merge (pickups). Defaults to 1. */
  n?: number;
  /** Item id whose icon to show. */
  item?: string;
  /** Card layout: an objective change, the opening briefing or an open world's act banner. Plain banners leave it unset. */
  kind?: "objective" | "briefing" | "act";
  /** Quest the card is about. */
  quest?: string;
  /** Display time override in ms. */
  ms?: number;
  /** Shortest time this notice stays up even with a backlog (defaults to the lane's). */
  minMs?: number;
  /** A queued notice with the same key takes this one's content instead of counting up. */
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

interface LaneRule {
  visible: number;
  queue: number;
  base: number;
  perChar: number;
  max: number;
  /** Shortest time a notice stays up once something is waiting behind it. */
  min: number;
}

/**
 * Whether the card lane waits: while a dialogue, shop or level-up panel covers play, and (#140)
 * while an open world's phone call is on screen. The call card and the cards share the top
 * centre, so a card that comes during a call queues behind it, its clock stopped, and shows
 * when the call ends or is hung up, instead of the two stacking on each other. The call is
 * not held back instead: the sim times it, so it would lose its seconds under a card.
 */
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

/** How long the opening briefing stays up unless dismissed. */
export const BRIEFING_MS = 9000;
/** Quest starts this soon after the briefing are covered by it. */
const BRIEFING_COVERS_MS = 2000;

export const humanize = (id: string) => id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * How much a waiting card matters when the queue is full (review of the HUD hand-in: the oldest card was
 * dropped, which could be "Mission passed" with its reward). 3: a result the player earned (a passed or
 * failed mission, a boss defeated). 2: what to do or what changed (an objective, the briefing, an act, a new
 * ability, a boss's entrance). 1: where you are and what is coming (a region banner, a wave).
 */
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
  /** Lane to the time it was held (major: behind a panel; hint: behind a card in an open world). */
  private holds: Partial<Record<Lane, number>> = {};
  /** Open worlds: hints wait while a card is up, so only one overlay teaches at a time. */
  cardsHoldHints = false;
  private lastMode: SimState["mode"] | null = null;
  private briefedAt = -Infinity;
  /** Bumped on every change; React reads it as the snapshot. */
  version = 0;
  /** Quest id to the time it last changed (tracker highlight). */
  questFlash: Record<string, number> = {};
  /** Item id to the time its counter last went up. */
  bump: Record<string, number> = {};
  hurtAt = 0;
  endText = "";
  /** The ending's title, when the story chose one (the `end` event's `title`). */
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
    const r = LANES[lane];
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

  /** Hold or release a lane: new notices queue, visible ones stop their clocks, and all resume on release. */
  private hold(lane: Lane, held: boolean): void {
    const t = this.now();
    const at = this.holds[lane];
    if (held && at === undefined) {
      this.holds[lane] = t;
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

  /** In an open world the hint lane waits while a card is up. */
  private syncHintHold(): void {
    if (this.cardsHoldHints) this.hold("hint", this.shown.major.length > 0);
  }

  /** Whether a lane is waiting (the HUD hides a held lane's visible notice). */
  laneHeld(lane: Lane): boolean {
    return this.isHeld(lane);
  }

  /**
   * #29: something that teaches or announces is on screen (a card, the act banner, a hint),
   * so the opening lesson waits its turn.
   */
  get teachingBusy(): boolean {
    return (this.shown.major.length > 0 && !this.isHeld("major")) || (this.shown.hint.length > 0 && !this.isHeld("hint"));
  }

  push(lane: Lane, input: NoticeInput): void {
    if (!input.title) return;
    const key = input.key ?? `${lane}:${input.title}:${input.sub ?? ""}`;
    const add = input.n ?? 1;
    const rule = LANES[lane];
    const t = this.now();
    // A replacing notice never merges into the visible one: its new content shows next.
    const live = input.replace ? undefined : this.shown[lane].find((x) => x.key === key);
    if (live) {
      live.count += add;
      // Keep a merged notice up long enough to read the new count.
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
      // Barks replace each other: only the newest line matters.
      this.shown.bark = [];
      this.show(lane, notice);
    } else if (this.shown[lane].length < rule.visible && this.queued[lane].length === 0 && !this.isHeld(lane)) {
      this.show(lane, notice);
    } else {
      this.queued[lane].push(notice);
      if (this.queued[lane].length > rule.queue) {
        // A full card queue loses its least important card, the oldest of those; the other lanes lose their oldest.
        const q = this.queued[lane];
        const low = lane === "major" ? Math.min(...q.map(cardRank)) : 0;
        q.splice(lane === "major" ? q.findIndex((n) => cardRank(n) === low) : 0, 1);
      }
      if (!this.isHeld(lane)) for (const s of this.shown[lane]) s.until = Math.min(s.until, Math.max(t, s.shownAt + (s.minMs ?? rule.min)));
    }
    this.changed();
  }

  /** Remove a visible notice early (e.g. a hint the player acted on). */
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

  /**
   * Put the opening briefing away on the player's key. Only a briefing on screen takes the key: while the
   * card lane is held behind a panel the card is not drawn, and a card the player cannot see must not be
   * dismissed by a press meant for the panel.
   */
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
    while (this.shown[lane].length < LANES[lane].visible && this.queued[lane].length > 0) {
      this.show(lane, this.queued[lane].shift()!);
      moved = true;
    }
    if (moved && this.queued[lane].length > 0) {
      for (const s of this.shown[lane]) s.until = Math.min(s.until, s.shownAt + (s.minMs ?? LANES[lane].min));
    }
    return moved;
  }

  private isHeld(lane: Lane): boolean {
    return this.holds[lane] !== undefined;
  }

  /**
   * Hold the card lane while a panel covers play (dialogue, shop, level-up): new
   * cards queue, a visible card's clock stops, and everything resumes when released.
   */
  setHeld(held: boolean): void {
    this.hold("major", held);
  }

  get held(): boolean {
    return this.isHeld("major");
  }

  /** Expire and promote. Returns true if anything changed. */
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

  /** Earliest time something expires, or null when nothing is showing. */
  nextDeadline(): number | null {
    if (this.pausedAt !== null) return null;
    let next: number | null = null;
    for (const lane of LANE_IDS) if (!this.isHeld(lane)) for (const n of this.shown[lane]) if (next === null || n.until < next) next = n.until;
    return next;
  }

  /** Freeze timers while the game is paused so nothing is missed behind the menu. */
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

  /**
   * Follow the game's mode: hold cards behind panels, and show the briefing card
   * when play starts from the title or intro. Call before `handle` with the same
   * state, so the briefing comes ahead of the opening quest event it covers.
   */
  observe(state: Pick<SimState, "mode" | "open">): void {
    const prev = this.lastMode;
    const mode = state.mode;
    this.lastMode = mode;
    this.setHeld(cardsWait(state));
    if (mode === "title") this.briefedAt = -Infinity;
    if (mode === "playing" && (prev === "title" || prev === "intro")) this.brief();
  }

  /** The "Your goal / First" card. Its content is read live from the state when drawn. */
  brief(): void {
    this.briefedAt = this.now();
    const live = this.shown.major.find((x) => x.kind === "briefing") ?? this.queued.major.find((x) => x.kind === "briefing");
    if (live) return;
    // Ahead of anything already waiting: it is the first thing a new player needs.
    const n: Notice = {
      title: "Your goal", kind: "briefing", ms: BRIEFING_MS, minMs: BRIEFING_MS * 0.6,
      id: ++this.seq, lane: "major", key: "briefing", count: 1, shownAt: 0, until: 0,
    };
    if (this.shown.major.length === 0 && !this.isHeld("major")) this.show("major", n);
    else this.queued.major.unshift(n);
    this.changed();
  }

  /** Turn sim events into notices. Unknown events are ignored. */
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
          // The briefing already says what to do first.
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
            // #208: the first phase's line was written and never shown (the sim sends a phase event only on a
            // phase change). It opens the fight as the boss's first line, unless it only repeats the intro.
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
          if (e.state === "start") this.push("major", { title: e.of ? `Wave ${e.n} of ${e.of}` : `Wave ${e.n}`, sub: "Incoming", tone: "wave" });
          else this.push("minor", { title: `Wave ${e.n} cleared`, tone: "good" });
          break;
        case "checkpoint":
          this.push("minor", { key: "checkpoint", title: "Checkpoint reached", tone: "good" });
          break;
        case "pickup": {
          const item = spec.items.find((x) => x.id === e.item);
          this.bump[e.item] = t;
          // Currency and collectibles have their own counters; abilities get a banner.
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
