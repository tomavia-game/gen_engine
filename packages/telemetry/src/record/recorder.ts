import {
  TELEMETRY_LIMITS, TELEMETRY_VERSION, TelemetryBatch, type EntityView, type InputFrame, type SimEvent, type SimState,
  type TelemetryEvent, type UiWord,
} from "@gen/spec";
import { BossTracker } from "./boss";
import { EventBuffer, PRIORITY } from "./buffer";
import { RECORD } from "./constants";
import { ActionCounts, FpsBuckets, UseTotals } from "./counters";
import { FallCause } from "./falls";
import { PositionGrid } from "./grid";
import { clampInt, count, safeId, secs, stageIx, tile, wallSecs } from "./ids";
import { PanelWatch, panelOf, type ClosedPanel } from "./panels";
import { PathTrail } from "./path";
import { QuestTracker } from "./quests";
import { StuckWatch, type StuckFinding } from "./stuck";
import type { HostSignal, Recorder, RecorderOptions, SessionHeader } from "./types";

const OPEN_AREA = "open";
const SECOND = 60 * RECORD.sampleSeconds;
const IDLE_FROM = 60 * RECORD.idleSeconds;

export function createRecorder(options: RecorderOptions): Recorder {
  return new SessionRecorder(options);
}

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
  private readonly panels = new PanelWatch();
  private readonly trail = new PathTrail();
  private readonly drove = new UseTotals();
  private readonly fired = new UseTotals();
  private readonly hurt = new UseTotals();
  private readonly isOpen: boolean;
  private readonly emitFn = (ev: TelemetryEvent): void => this.buffer.push(ev);

  private wallMs = 0;
  private batchWallMs = 0;
  private lastTick = -1;
  private now = 0;
  private playTicks = 0;
  private batchTicks = 0;
  private nextSample = 0;
  private nextScan = 0;
  private nextTrail = 0;
  private quietTicks = 0;
  private idleTicks = 0;
  private menuMs = 0;
  private hiddenMs = 0;
  private lostBatches = 0;
  private active = false;
  private moving = false;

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

  private playerIdx = -1;
  private pos = { x: 0, y: 0, ok: false };
  private lastGuide = "";
  private spot: { area: string; target?: { area: string; x: number; y: number } } | null = null;
  private lastProgress = 0;
  private lastCur = "";
  private playingNow = false;

  constructor(options: RecorderOptions) {
    this.header = { ...options.header };
    this.grid = new PositionGrid(options.world);
    this.quests = new QuestTracker(options.spec);
    this.cause = new FallCause(options.world);
    this.isOpen = !!options.spec.open;
  }

  input(frame: InputFrame): void {
    const playing = this.playingNow && !this.hidden;
    const rise = this.acts.input(frame.buttons | 0, playing);
    const moving = frame.moveX !== 0 || frame.moveY !== 0;
    if (moving && playing) this.moving = true;
    if (moving || frame.buttons !== 0) this.active = true;
    this.quests.input(playing && (rise !== 0 || moving));
  }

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
      const vehicle = state.open?.vehicle;
      if (vehicle) this.drove.add(vehicle.ref, d);
    }
    this.quiet(playing && !this.hidden, d);
    if (!this.hidden) this.panel(panelOf(state), ms);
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
          else if (ev.t === "attack") this.fired.add(ev.weapon, 1);
          break;
        case "player_hurt":
          this.hurt.add(this.cause.source(state, ev.src, ev.x, ev.y, now), ev.dmg);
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
          if (!this.ended) end = ev.result;
          break;
        default:
          break;
      }
    }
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
    if (progress || this.ended) this.progressed();
    if (playing && !this.hidden && this.playTicks >= this.nextSample) {
      this.nextSample = this.playTicks + SECOND;
      this.second(state, t);
    }
  }

  private progressed(): void {
    this.stuck.progress(this.playTicks);
    this.acts.newSpell();
  }

  private quiet(playing: boolean, ticks: number): void {
    if (!playing || this.active) this.quietTicks = 0;
    else {
      const before = this.quietTicks;
      this.quietTicks += ticks;
      if (this.quietTicks >= IDLE_FROM) this.idleTicks += before >= IDLE_FROM ? ticks : this.quietTicks;
    }
    this.active = false;
  }

  private panel(word: UiWord | null, ms: number): void {
    if (word) this.menuMs += ms;
    this.closed(this.panels.see(word, ms));
  }

  private closed(panel: ClosedPanel | null): void {
    if (panel) this.emit({ e: "ui", t: this.t(), w: panel.w, dt: wallSecs(panel.ms) });
  }

  private hostPanel(w: UiWord, on: boolean, seconds: number | undefined): void {
    if (!this.begun || on) return;
    const ms = Math.max(0, seconds ?? 0) * 1000;
    this.menuMs += ms;
    this.closed({ w, ms });
  }

  private second(state: SimState, t: number): void {
    const moving = this.moving;
    this.moving = false;
    const me = this.player(state);
    if (me) {
      this.pos.x = me.x;
      this.pos.y = me.y;
      this.pos.ok = true;
      this.grid.add(state.areaId, me.x, me.y);
      this.stuck.sample(this.playTicks, me.x, me.y, moving);
      if (this.playTicks >= this.nextTrail) {
        this.nextTrail = this.playTicks + RECORD.pathSeconds * 60;
        this.trail.add(state.areaId, t, me.x, me.y);
      }
    }
    const g = state.guide;
    const instr = g?.instruction ?? "";
    if (instr !== this.lastGuide) {
      this.lastGuide = instr;
      this.progressed();
      return;
    }
    if (!g || !this.quests.cur || state.boss || this.ended) {
      this.progressed();
      return;
    }
    const tg = g.target;
    this.spot = { area: state.areaId, ...(tg ? { target: { area: tg.area, x: tg.x, y: tg.y } } : {}) };
    const f = this.stuck.check(this.playTicks, this.targetHere());
    if (f) this.stuckEvent(f, t);
  }

  private targetHere(): { x: number; y: number } | null {
    const target = this.spot?.target;
    return target && target.area === this.spot!.area ? target : null;
  }

  private stuckEvent(f: StuckFinding, t: number): void {
    const spot = this.spot;
    if (!spot) return;
    const tg = spot.target;
    const pressed = this.acts.mostPressed();
    this.acts.newSpell();
    this.buffer.push(
      {
        e: "stuck", t, a: safeId(spot.area), x: tile(f.x), y: tile(f.y),
        ...(tg ? { gx: tile(tg.x), gy: tile(tg.y), ...(tg.area === spot.area ? {} : { ga: safeId(tg.area) }) } : {}),
        how: f.how, dt: secs(f.ticks), ...this.at(), mv: f.moving, ...(pressed.length ? { p: pressed } : {}),
      },
      f.repeat ? PRIORITY.stuckAgain : PRIORITY.stuck,
    );
  }

  private stuckTail(t: number): void {
    if (!this.spot) return;
    const f = this.stuck.tail(this.playTicks, this.targetHere());
    if (f) this.stuckEvent(f, t);
  }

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
    return clampInt(this.wallMs / 1000 + 1e-6, 0, 86_400);
  }

  private emit(ev: TelemetryEvent): void {
    this.buffer.push(ev);
  }

  signal(s: HostSignal): void {
    const t = this.t();
    switch (s.t) {
      case "help":
        if (this.begun) this.emit({ e: "help", t, ...(this.lastArea ? { a: safeId(this.lastArea) } : {}), ...this.at() });
        break;
      case "hidden":
        if (this.hidden) break;
        this.hidden = true;
        this.quietTicks = 0;
        if (this.begun && !this.ended) {
          this.stuckTail(t);
          const boss = this.boss.open?.ref;
          const rest = { ...(this.lastArea ? { a: safeId(this.lastArea) } : {}), played: secs(this.now), ...(boss ? { boss: safeId(boss) } : {}), ...this.at() };
          this.emit({ e: "quit", t, ...rest, ...(this.pos.ok ? { x: tile(this.pos.x), y: tile(this.pos.y) } : {}), ...(s.how ? { how: s.how } : {}) });
          this.quitPending = rest;
        }
        break;
      case "visible":
        if (!this.hidden) break;
        this.hidden = false;
        if (this.begun) this.hiddenMs += Math.max(0, s.seconds ?? 0) * 1000;
        if (this.quitPending) this.emit({ e: "resume", t, ...this.quitPending });
        this.quitPending = null;
        break;
      case "paused":
        this.hostPanel("pause", s.on, s.seconds);
        break;
      case "ui":
        this.hostPanel(s.w, s.on, s.seconds);
        break;
      case "fault":
        this.emit({ e: "fault", t, why: s.why, ...(this.lastArea ? { a: safeId(this.lastArea) } : {}), ...this.at() });
        break;
      case "lost":
        this.lostBatches += Math.max(0, s.n);
        break;
      case "restart":
        if (!this.begun) break;
        this.panel(null, 0);
        this.emit({ e: "restart", t, ...this.at() });
        this.boss.leave(this.now, t, this.emitFn);
        this.quests.reset();
        this.cause.reset();
        this.progressed();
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
        if (s.scr) this.header.scr = s.scr;
        if (s.load) this.header.load = s.load;
        if (s.cam) {
          if (this.begun && this.header.cam && s.cam !== this.header.cam) this.emit({ e: "cam", t, to: s.cam });
          this.header.cam = s.cam;
        }
        break;
      case "rebound": {
        const ids = [...new Set(s.actions.map(safeId))].filter((a) => a !== "unknown").slice(0, TELEMETRY_LIMITS.actions);
        this.rebound = ids;
        break;
      }
    }
  }

  take(): TelemetryBatch | null {
    if (!this.begun || this.seq >= TELEMETRY_LIMITS.batchesPerSession) return null;
    if (!this.buffer.length && this.batchTicks < SECOND && this.rebound === null) return null;
    const h = this.header;
    const batch: TelemetryBatch = {
      v: TELEMETRY_VERSION, s: h.s, g: h.g, gv: h.gv, seq: this.seq, dev: h.dev, inp: h.inp, kind: h.kind, diff: h.diff, r: h.r,
      ...(h.cam ? { cam: h.cam } : {}), ...(h.build ? { build: h.build } : {}), ...(h.auto ? { auto: true as const } : {}),
      ...(h.probe ? { probe: true as const } : {}), ...(h.scr ? { scr: h.scr } : {}), ...(h.load && this.seq === 0 ? { load: h.load } : {}),
      played: secs(this.batchTicks),
      wall: wallSecs(this.batchWallMs),
      ev: [],
    };
    if (this.lostBatches > 0) batch.lost = count(this.lostBatches);
    if (this.hiddenMs > 0) batch.hid = wallSecs(this.hiddenMs);
    if (this.idleTicks > 0) batch.idle = secs(this.idleTicks);
    if (this.menuMs > 0) batch.menu = wallSecs(this.menuMs);
    const path = this.trail.drain();
    if (path) batch.path = path;
    const veh = this.drove.drain(secs);
    if (veh) batch.veh = veh;
    const wpn = this.fired.drain(count);
    if (wpn) batch.wpn = wpn;
    const dmg = this.hurt.drain(count);
    if (dmg) batch.dmg = dmg;
    const acts = this.acts.drain();
    if (acts) batch.acts = acts;
    if (this.rebound) batch.rebound = this.rebound;
    const fps = this.fps.drain();
    if (fps) batch.fps = fps;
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
    this.lostBatches = 0;
    this.hiddenMs = 0;
    this.idleTicks = 0;
    this.menuMs = 0;
    this.rebound = null;
    this.seq++;
    if (JSON.stringify(batch).length > TELEMETRY_LIMITS.batchBytes) delete batch.grid;
    if (!TelemetryBatch.safeParse(batch).success) {
      batch.ev = [];
      delete batch.grid;
      delete batch.acts;
      delete batch.rebound;
      delete batch.fps;
      delete batch.path;
      delete batch.veh;
      delete batch.wpn;
      delete batch.dmg;
    }
    return batch;
  }
}
