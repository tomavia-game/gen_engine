import type { GameSpec, QuestView, TelemetryEvent } from "@gen/spec";
import { count, safeId, secs, stageIx } from "./ids";

interface Track {
  state: QuestView["state"];
  stage: number;
  start: number;
  qStart: number;
  falls: number;
  n: number;
  readFrom: number;
  read: number;
}

export interface At {
  q: string;
  i: number;
  k: string;
}

export type Emit = (ev: TelemetryEvent) => void;

export class QuestTracker {
  private readonly kinds = new Map<string, string[]>();
  private tracks = new Map<string, Track>();
  private readonly starts = new Map<string, number>();
  private index = new Map<string, number>();
  cur: At | null = null;
  curProgress = 0;
  play = 0;
  private readonly last = new Map<string, number>();
  private waiting = false;
  private hadInput = false;

  constructor(spec: GameSpec) {
    for (const q of spec.quests) this.kinds.set(q.id, q.stages.map((s) => safeId(s.objective.type)));
  }

  kindOf(quest: string, stage: number): string {
    return this.kinds.get(quest)?.[stage] ?? "unknown";
  }

  view(quests: readonly QuestView[], id: string): QuestView | undefined {
    const i = this.index.get(id);
    if (i !== undefined && quests[i]?.id === id) return quests[i];
    this.index = new Map();
    for (let k = 0; k < quests.length; k++) this.index.set(quests[k]!.id, k);
    const j = this.index.get(id);
    return j === undefined ? undefined : quests[j];
  }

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

  lastStage(quest: string): number | undefined {
    return this.last.get(quest);
  }

  input(acted: boolean): void {
    this.hadInput = true;
    if (!acted || !this.waiting) return;
    this.waiting = false;
    for (const tr of this.tracks.values()) if (tr.state === "active" && tr.read < 0) tr.read = this.play - tr.readFrom;
  }

  abandon(quest: string): void {
    const tr = this.tracks.get(quest);
    if (tr) tr.state = "inactive";
  }

  retry(q: QuestView | undefined, now: number, t: number, emit: Emit): void {
    if (!q || q.state !== "active") return;
    const prev = this.tracks.get(q.id);
    this.begin(q, now, prev?.qStart ?? now, t, emit);
  }

  fall(): void {
    for (const tr of this.tracks.values()) if (tr.state === "active") tr.falls++;
  }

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
