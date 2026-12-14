/**
 * The session recorder: what the player shell sees (live state, the frame's events, each
 * step's input, a few host signals) turned into TelemetryBatch values.
 *
 * Cost: per frame, one pass over the frame's events plus a few comparisons. The quest list
 * is compared when a quest or mission event arrived and otherwise once a second; position
 * samples, the stuck check and the search for the player entity run once per simulated
 * second of play. Nothing is allocated per frame in the steady state apart from events.
 *
 * Time: `t` on every event is whole wall-clock seconds of the session while the page was
 * visible (from `frameMs`); every duration (`dt`, `played`) is simulated seconds, counted
 * from `state.tick`, so people and bots compare in the same units. A restart (a new sim,
 * `state.tick` from 0) or a loaded save is a jump the recorder does not count as play.
 */
import {
  TELEMETRY_LIMITS, TELEMETRY_VERSION, TelemetryBatch, type EntityView, type InputFrame, type SimEvent, type SimState,
  type TelemetryEvent,
} from "@gen/spec";
import { BossTracker } from "./boss";
import { EventBuffer, PRIORITY } from "./buffer";
import { RECORD } from "./constants";
import { ActionCounts, FpsBuckets } from "./counters";
import { FallCause } from "./falls";
import { PositionGrid } from "./grid";
import { clampInt, count, safeId, secs, stageIx, tile } from "./ids";
import { QuestTracker } from "./quests";
import { StuckWatch } from "./stuck";
import type { HostSignal, Recorder, RecorderOptions, SessionHeader } from "./types";

/** The single area of an open world; its districts (state.open.region) count as areas instead. */
const OPEN_AREA = "open";
const SECOND = 60 * RECORD.sampleSeconds;

export function createRecorder(options: RecorderOptions): Recorder {
  return new SessionRecorder(options);
}

/** Exported for tests that look inside; hosts use createRecorder. */
export class SessionRecorder implements Recorder {
  private readonly header: SessionHeader;
  readonly buffer = new EventBuffer();
  readonly grid: PositionGrid;
  private readonly acts = new ActionCounts();
  private readonly fps = new FpsBuckets();
  private readonly quests: QuestTracker;
  private readonly boss = new BossTracker();
  private readonly cause: FallCause;
  private readonly stuck = new StuckWatch();
  private readonly isOpen: boolean;
  private readonly emitFn = (ev: TelemetryEvent): void => this.buffer.push(ev);

  /* clocks */
  private wallMs = 0;
  private batchWallMs = 0;
  private lastTick = -1;
  /** Session ticks since play began (not counting jumps), ticks of play (mode "playing", visible) and ticks in this batch. */
  private now = 0;
  private playTicks = 0;
  private batchTicks = 0;
  private nextSample = 0;
  private nextScan = 0;

  /* session */
  private begun = false;
  private ended = false;
  private hidden = false;
  private quitPending: { a?: string; played: number; boss?: string; q?: string; i?: number; k?: string } | null = null;
  private seq = 0;
  private falls = 0;
  private down = false;
  private lastArea = "";
  private lastRegion = "";
  private readonly visits = new Map<string, number>();
  private readonly missionTries = new Map<string, number>();
  private rebound: string[] | null = null;

  /* the player and the objective, as last seen */
  private playerIdx = -1;
  private pos = { x: 0, y: 0, ok: false };
  private lastGuide = "";
  private lastProgress = 0;
  private lastCur = "";
  /** The mode was "playing" at the last frame (an input step is the next step of that state). */
  private playingNow = false;

  constructor(options: RecorderOptions) {
    this.header = { ...options.header };
    this.grid = new PositionGrid(options.world);
    this.quests = new QuestTracker(options.spec);
    this.cause = new FallCause(options.world);
    this.isOpen = !!options.spec.open;
  }

  /* ------------------------------------------------------------- input */

  input(frame: InputFrame): void {
    const rise = this.acts.input(frame.buttons | 0);
    // Reading time: the first step that moves or presses a button while the game is played (not
    // a key that turns a dialogue page or a menu) ends it for every stage waiting.
    this.quests.input(this.playingNow && !this.hidden && (rise !== 0 || frame.moveX !== 0 || frame.moveY !== 0));
  }

  /* ------------------------------------------------------------- frame */

  frame(state: SimState, events: readonly SimEvent[], frameMs: number): void {
    const ms = frameMs > 0 ? Math.min(frameMs, RECORD.maxFrameMs) : 0;
    if (!this.hidden) {
      this.wallMs += ms;
      this.batchWallMs += ms;
    }
    let d = 0;
    if (this.lastTick >= 0) {
      d = state.tick - this.lastTick;
      if (d < 0 || d > RECORD.maxTickJump) d = 0;
    }
    this.lastTick = state.tick;
    const playing = state.mode === "playing";
    this.playingNow = playing;
    if (!this.begun) {
      if (!playing) return;
      this.begun = true;
      d = 0;
      this.emit({ e: "begin", t: this.t() });
    }
    if (!this.ended) {
      this.now += d;
      this.batchTicks += d;
    }
    if (playing && !this.hidden) {
      this.playTicks += d;
      this.fps.add(ms);
    }
    if (playing && state.player.hp > 0) this.down = false;
    const t = this.t();
    const now = this.now;
    const pid = state.player.entity;
    let questDirty = this.nextScan === 0;
    let progress = false;
    let end: "won" | "lost" | "" = "";

    for (let k = 0; k < events.length; k++) {
      const ev = events[k]!;
      switch (ev.t) {
        case "quest":
          questDirty = progress = true;
          break;
        case "mission":
          questDirty = progress = true;
          this.mission(state, ev, now, t);
          break;
        case "pickup": case "race": case "craft": case "discover": case "checkpoint":
          progress = true;
          break;
        case "object":
          if (ev.state === "open" || ev.state === "use" || ev.state === "on") progress = true;
          break;
        case "dialogue":
          if (ev.state === "open") progress = true;
          break;
        case "attack": case "shoot": case "tell":
          if (ev.id !== pid) this.cause.attacker(ev.id, now);
          break;
        case "crash":
          if (ev.id !== state.open?.vehicle?.entity) this.cause.attacker(ev.id, now);
          break;
        case "need":
          if (ev.state === "empty") this.cause.needEmpty(now);
          break;
        case "death":
          if (ev.kind === "player") this.fall(state, ev.x, ev.y, false, t);
          break;
        case "busted":
          this.fall(state, this.pos.x, this.pos.y, true, t);
          break;
        case "boss":
          if (ev.state === "defeated") {
            this.boss.defeated(ev.ref, now, t, this.emitFn);
            progress = true;
          }
          break;
        case "respawn":
          this.boss.respawned();
          break;
        case "end":
          // Sent after the quest scan below, so the last stage's finish comes before it.
          if (!this.ended) end = ev.result;
          break;
        default:
          break;
      }
    }
    // Knocked down without a death event of the player (a fall the recorder did not see happen, or a lost game).
    if ((state.mode === "dead" || (state.mode === "lost" && !this.ended)) && !this.down) this.fall(state, this.pos.x, this.pos.y, false, t);

    this.quests.play = this.playTicks;
    if (questDirty || now >= this.nextScan) {
      this.nextScan = now + SECOND;
      this.quests.scan(state.quests, now, t, this.emitFn);
      const c = this.quests.cur;
      const key = c ? `${c.q}#${c.i}` : "";
      if (key !== this.lastCur) (this.lastCur = key), (progress = true);
      if (this.quests.curProgress !== this.lastProgress) (this.lastProgress = this.quests.curProgress), (progress = true);
    }
    if (end) {
      this.boss.leave(now, t, this.emitFn);
      this.emit({ e: "end", t, r: end, played: secs(now), falls: count(this.falls) });
      this.ended = true;
    }
    if (!this.ended && (this.boss.frame(state, now, t, this.emitFn) || state.boss)) progress = true;
    if (state.areaId !== this.lastArea) {
      this.lastArea = state.areaId;
      this.playerIdx = -1;
      progress = true;
      if (!(this.isOpen && state.areaId === OPEN_AREA)) this.visit(state.areaId, t);
    }
    if (this.isOpen) {
      const r = state.open?.region ?? "";
      if (r && r !== this.lastRegion) {
        this.lastRegion = r;
        this.visit(r, t);
      }
    }
    if (progress || this.ended) this.stuck.progress(this.playTicks);
    if (playing && !this.hidden && this.playTicks >= this.nextSample) {
      this.nextSample = this.playTicks + SECOND;
      this.second(state, t);
    }
  }

  /** Once per second of play: the player's position, the grid, the guide and the stuck check. */
  private second(state: SimState, t: number): void {
    const me = this.player(state);
    if (me) {
      this.pos.x = me.x;
      this.pos.y = me.y;
      this.pos.ok = true;
      this.grid.add(state.areaId, me.x, me.y);
      this.stuck.sample(this.playTicks, me.x, me.y);
    }
    const g = state.guide;
    const instr = g?.instruction ?? "";
    if (instr !== this.lastGuide) {
      this.lastGuide = instr;
      this.stuck.progress(this.playTicks);
      return;
    }
    if (!g || !this.quests.cur || state.boss || this.ended) {
      this.stuck.progress(this.playTicks);
      return;
    }
    const tg = g.target && g.target.area === state.areaId ? g.target : null;
    const f = this.stuck.check(this.playTicks, tg);
    if (!f) return;
    this.buffer.push(
      {
        e: "stuck", t, a: safeId(state.areaId), x: tile(f.x), y: tile(f.y),
        ...(tg ? { gx: tile(tg.x), gy: tile(tg.y) } : {}),
        how: f.how, dt: secs(f.ticks), ...this.at(),
      },
      f.repeat ? PRIORITY.stuckAgain : PRIORITY.stuck,
    );
  }

  /** The entity the player is (their vehicle while driving), through a cached index. */
  private player(state: SimState): EntityView | null {
    const id = state.open?.vehicle?.entity ?? state.player.entity;
    const ents = state.entities;
    const c = ents[this.playerIdx];
    if (c && c.id === id) return c;
    for (let k = 0; k < ents.length; k++) if (ents[k]!.id === id) {
      this.playerIdx = k;
      return ents[k]!;
    }
    this.playerIdx = -1;
    return null;
  }

  private mission(state: SimState, ev: Extract<SimEvent, { t: "mission" }>, now: number, t: number): void {
    const q = this.quests.view(state.quests, ev.quest);
    // The live stage while the quest is active; a fail, retry or abandon seen after the quest
    // reset or went back to the map (abandoned: inactive at stage 0) names the last stage it had.
    const ended = ev.state === "failed" || ev.state === "retry" || ev.state === "abandoned";
    const i = q?.state === "active" ? q.stage : ended ? this.quests.lastStage(ev.quest) : undefined;
    this.emit({ e: "mission", t, q: safeId(ev.quest), ...(i !== undefined ? { i: stageIx(i) } : {}), s: ev.state, ...(q?.kind ? { mk: q.kind } : {}) });
    if (ev.state === "abandoned") this.quests.abandon(ev.quest);
    if (ev.state === "started" || ev.state === "retry") {
      const n = (this.missionTries.get(ev.quest) ?? 0) + 1;
      this.missionTries.set(ev.quest, n);
      if (n >= 2) this.emit({ e: "again", t, what: "mission", id: safeId(ev.quest), n: count(n) });
    }
    if (ev.state === "retry") this.quests.retry(q, now, t, this.emitFn);
  }

  private fall(state: SimState, x: number, y: number, busted: boolean, t: number): void {
    if (this.down) return;
    this.down = true;
    const by = this.cause.cause(state, x, y, this.now, busted);
    const boss = this.boss.open?.ref;
    this.emit({ e: "fall", t, a: safeId(state.areaId), x: tile(x), y: tile(y), by, ...(boss ? { boss: safeId(boss) } : {}), ...this.at() });
    this.falls++;
    this.quests.fall();
    this.boss.fell(this.now, t, this.emitFn, !busted);
  }

  private visit(id: string, t: number): void {
    const n = (this.visits.get(id) ?? 0) + 1;
    this.visits.set(id, n);
    if (n >= 2) this.emit({ e: "again", t, what: "area", id: safeId(id), n: count(n) });
  }

  private at(): { q?: string; i?: number; k?: string } {
    const c = this.quests.cur;
    return c ? { q: safeId(c.q), i: stageIx(c.i), k: c.k } : {};
  }

  private t(): number {
    // A hair over, so 60 frames of 1000/60 ms are a whole second despite rounding.
    return clampInt(this.wallMs / 1000 + 1e-6, 0, 86_400);
  }

  private emit(ev: TelemetryEvent): void {
    this.buffer.push(ev);
  }

  /* ------------------------------------------------------------ signals */

  signal(s: HostSignal): void {
    const t = this.t();
    switch (s.t) {
      case "help":
        if (this.begun) this.emit({ e: "help", t, ...(this.lastArea ? { a: safeId(this.lastArea) } : {}), ...this.at() });
        break;
      case "hidden":
        if (this.hidden) break;
        this.hidden = true;
        if (this.begun && !this.ended) {
          const boss = this.boss.open?.ref;
          const rest = { ...(this.lastArea ? { a: safeId(this.lastArea) } : {}), played: secs(this.now), ...(boss ? { boss: safeId(boss) } : {}), ...this.at() };
          this.emit({ e: "quit", t, ...rest });
          this.quitPending = rest;
        }
        break;
      case "visible":
        if (!this.hidden) break;
        this.hidden = false;
        // A resume repeats the quit it cancels, so the export can take that quit back out without joining batches.
        if (this.quitPending) this.emit({ e: "resume", t, ...this.quitPending });
        this.quitPending = null;
        break;
      case "restart":
        if (!this.begun) break;
        this.emit({ e: "restart", t, ...this.at() });
        this.boss.leave(this.now, t, this.emitFn);
        this.quests.reset();
        this.cause.reset();
        this.stuck.progress(this.playTicks);
        this.acts.release();
        this.lastTick = -1;
        this.lastArea = "";
        this.lastRegion = "";
        this.lastGuide = "";
        this.lastCur = "";
        this.playerIdx = -1;
        this.pos.ok = false;
        this.down = false;
        this.ended = false;
        this.nextScan = 0;
        break;
      case "device":
        if (s.inp) this.header.inp = s.inp;
        if (s.r) this.header.r = s.r;
        if (s.cam) this.header.cam = s.cam;
        break;
      case "rebound": {
        const ids = [...new Set(s.actions.map(safeId))].filter((a) => a !== "unknown").slice(0, TELEMETRY_LIMITS.actions);
        this.rebound = ids;
        break;
      }
    }
  }

  /* -------------------------------------------------------------- batch */

  take(): TelemetryBatch | null {
    if (this.seq >= TELEMETRY_LIMITS.batchesPerSession) return null;
    if (!this.buffer.length && this.batchTicks < SECOND && this.rebound === null) return null;
    const h = this.header;
    const batch: TelemetryBatch = {
      v: TELEMETRY_VERSION, s: h.s, g: h.g, gv: h.gv, seq: this.seq, dev: h.dev, inp: h.inp, kind: h.kind, diff: h.diff, r: h.r,
      ...(h.cam ? { cam: h.cam } : {}), ...(h.build ? { build: h.build } : {}), ...(h.auto ? { auto: true as const } : {}),
      played: secs(this.batchTicks),
      wall: Math.min(86_400, Math.round(this.batchWallMs / 100) / 10),
      ev: [],
    };
    const acts = this.acts.drain();
    if (acts) batch.acts = acts;
    if (this.rebound) batch.rebound = this.rebound;
    const fps = this.fps.drain();
    if (fps) batch.fps = fps;
    // Events in order while they fit; the rest wait for the next batch.
    const budget = TELEMETRY_LIMITS.batchBytes - RECORD.byteMargin;
    let size = JSON.stringify(batch).length;
    let n = 0;
    const evs = this.buffer.events;
    while (n < evs.length && n < TELEMETRY_LIMITS.eventsPerBatch) {
      const c = JSON.stringify(evs[n]).length + 1;
      if (size + c > budget) break;
      size += c;
      n++;
    }
    batch.ev = this.buffer.shift(n);
    const grid = this.grid.drain(budget - size - 12);
    if (grid.length) batch.grid = grid;
    this.batchTicks = 0;
    this.batchWallMs = 0;
    this.rebound = null;
    this.seq++;
    if (JSON.stringify(batch).length > TELEMETRY_LIMITS.batchBytes) delete batch.grid;
    // Built to the schema; the check is a last guard so a bug can never send a batch the route refuses.
    if (!TelemetryBatch.safeParse(batch).success) {
      batch.ev = [];
      delete batch.grid;
      delete batch.acts;
      delete batch.rebound;
      delete batch.fps;
    }
    return batch;
  }
}
