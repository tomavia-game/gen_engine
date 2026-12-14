/**
 * Quest stages from the live quest list: when each stage starts and finishes, how long it
 * took in simulated seconds, and the falls during it.
 *
 * A stage "starts" when its quest becomes active, when the stage index changes, and when a
 * failed mission stage is retried (the `mission` "retry" event: the index stays the same,
 * so the state alone cannot show it). It "finishes" only when the index moves forward or
 * the quest turns "done". Everything else that ends a stage is not a finish:
 *   - a mission that fails keeps its index, so it never looks finished; "retry" starts
 *     the stage again (n + 1) with a fresh clock and fall count;
 *   - a mission abandoned goes back to "inactive" at stage 0: the stage just ends;
 *   - a plain quest given up starts over at stage 0: the index moved backwards, which
 *     starts stage 0 again without finishing anything.
 * So a mission failed twice and passed on the third try shows `stage` n = 1, 2, 3 and one
 * `stage_done` with n = 3.
 *
 * The last stage each quest had active is remembered (`lastStage`), so a mission event seen
 * after the quest went back to the map ("abandoned": inactive at stage 0) still names the
 * stage it was given up at.
 *
 * Reading time: each stage started notes the play clock (`play`, ticks of mode "playing" with
 * the page visible, set by the recorder) and waits for the first input step with movement or
 * a button press (`input`). Its `stage_done` then carries `read`: the play from the start to
 * that input, or the whole stage when none came, capped at the stage's `dt`. Only stages
 * waiting for one are visited on an input, and each settles once, so the cost per frame stays
 * O(1) amortised. No `read` is sent before the host has fed any input.
 */
import type { GameSpec, QuestView, TelemetryEvent } from "@gen/spec";
import { count, safeId, secs, stageIx } from "./ids";

interface Track {
  state: QuestView["state"];
  stage: number;
  /** Session ticks when the current stage and the quest began. */
  start: number;
  qStart: number;
  falls: number;
  n: number;
  /** Play ticks when the stage began, and the play ticks to its first input (-1 while waiting). */
  readFrom: number;
  read: number;
}

/** The stage events happen in (the `At` fields). */
export interface At {
  q: string;
  i: number;
  k: string;
}

export type Emit = (ev: TelemetryEvent) => void;

export class QuestTracker {
  private readonly kinds = new Map<string, string[]>();
  private tracks = new Map<string, Track>();
  /** Starts per "quest#stage" over the whole session (survives a restart). */
  private readonly starts = new Map<string, number>();
  private index = new Map<string, number>();
  /** The stage the player is on: the running mission, else the first active main quest, else the first active quest. */
  cur: At | null = null;
  /** The current quest's progress counter, for the stuck clock. */
  curProgress = 0;
  /** Ticks of play so far (the recorder's clock for reading time), set before each scan. */
  play = 0;
  /** The last stage index each quest had active (cleared by a restart). */
  private readonly last = new Map<string, number>();
  /** Some stage waits for its first input; the host has fed any input at all. */
  private waiting = false;
  private hadInput = false;

  constructor(spec: GameSpec) {
    for (const q of spec.quests) this.kinds.set(q.id, q.stages.map((s) => safeId(s.objective.type)));
  }

  kindOf(quest: string, stage: number): string {
    return this.kinds.get(quest)?.[stage] ?? "unknown";
  }

  /** The live view of a quest, through a cached index. */
  view(quests: readonly QuestView[], id: string): QuestView | undefined {
    const i = this.index.get(id);
    if (i !== undefined && quests[i]?.id === id) return quests[i];
    this.index = new Map();
    for (let k = 0; k < quests.length; k++) this.index.set(quests[k]!.id, k);
    const j = this.index.get(id);
    return j === undefined ? undefined : quests[j];
  }

  /** Compare the quest list with what was seen last; emits stage starts and finishes. */
  scan(quests: readonly QuestView[], now: number, t: number, emit: Emit): void {
    let mission: QuestView | null = null;
    let main: QuestView | null = null;
    let any: QuestView | null = null;
    for (let k = 0; k < quests.length; k++) {
      const q = quests[k]!;
      const prev = this.tracks.get(q.id);
      if (q.state === "active") {
        if (!prev || prev.state !== "active") this.begin(q, now, now, t, emit);
        else if (q.stage !== prev.stage) {
          if (q.stage > prev.stage) this.done(q.id, prev, now, t, emit);
          this.begin(q, now, prev.qStart, t, emit);
        }
        if (q.kind && !mission) mission = q;
        if (q.main && !main) main = q;
        if (!any) any = q;
      } else if (prev && prev.state === "active") {
        if (q.state === "done") {
          this.done(q.id, prev, now, t, emit);
          emit({ e: "quest_done", t, q: safeId(q.id), dt: secs(now - prev.qStart), ...(q.main ? { main: true } : {}) });
        }
        prev.state = q.state;
      }
    }
    const c = mission ?? main ?? any;
    if (!c) this.cur = null;
    else if (!this.cur || this.cur.q !== c.id || this.cur.i !== c.stage) this.cur = { q: c.id, i: c.stage, k: this.kindOf(c.id, c.stage) };
    this.curProgress = c ? c.progress : 0;
  }

  /** The last stage `quest` had active, or undefined when it never had one this session (since a restart). */
  lastStage(quest: string): number | undefined {
    return this.last.get(quest);
  }

  /**
   * One input step (before the sim steps). `acted`: it moved or pressed a button while the game
   * was being played. Stages still waiting take the play clock now as their reading time.
   */
  input(acted: boolean): void {
    this.hadInput = true;
    if (!acted || !this.waiting) return;
    this.waiting = false;
    for (const tr of this.tracks.values()) if (tr.state === "active" && tr.read < 0) tr.read = this.play - tr.readFrom;
  }

  /** `mission` "abandoned": the stage in progress ends there, unfinished (the quest is back on the map). */
  abandon(quest: string): void {
    const tr = this.tracks.get(quest);
    if (tr) tr.state = "inactive";
  }

  /** `mission` "retry": the failed stage starts again from its beginning. */
  retry(q: QuestView | undefined, now: number, t: number, emit: Emit): void {
    if (!q || q.state !== "active") return;
    const prev = this.tracks.get(q.id);
    this.begin(q, now, prev?.qStart ?? now, t, emit);
  }

  /** A fall counts against every stage in progress. */
  fall(): void {
    for (const tr of this.tracks.values()) if (tr.state === "active") tr.falls++;
  }

  /** The host made a new sim (Restart): stages in progress end unfinished; the start counts stay. */
  reset(): void {
    this.tracks = new Map();
    this.index = new Map();
    this.last.clear();
    this.waiting = false;
    this.cur = null;
    this.curProgress = 0;
  }

  private begin(q: QuestView, now: number, qStart: number, t: number, emit: Emit): void {
    const key = `${q.id}#${q.stage}`;
    const n = (this.starts.get(key) ?? 0) + 1;
    this.starts.set(key, n);
    let tr = this.tracks.get(q.id);
    const fresh = { state: "active" as const, stage: q.stage, start: now, qStart, falls: 0, n, readFrom: this.play, read: -1 };
    if (!tr) {
      tr = fresh;
      this.tracks.set(q.id, tr);
    } else Object.assign(tr, fresh);
    this.last.set(q.id, q.stage);
    this.waiting = true;
    emit({ e: "stage", t, q: safeId(q.id), i: stageIx(q.stage), k: this.kindOf(q.id, q.stage), n: count(n), ...(q.main ? { main: true } : {}) });
  }

  private done(quest: string, tr: Track, now: number, t: number, emit: Emit): void {
    const dt = secs(now - tr.start);
    const read = this.hadInput ? Math.min(dt, secs(Math.max(0, tr.read >= 0 ? tr.read : this.play - tr.readFrom))) : -1;
    emit({
      e: "stage_done", t, q: safeId(quest), i: stageIx(tr.stage), k: this.kindOf(quest, tr.stage), dt, falls: count(tr.falls), n: count(tr.n),
      ...(read >= 0 ? { read } : {}),
    });
  }
}
