import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, TELEMETRY_LIMITS, TelemetryBatch, Tile, type SimEvent, type TelemetryEvent } from "@gen/spec";
import { RECORD } from "./constants";
import { createRecorder } from "./recorder";
import { Driver, HEADER, entity, makeSpec, makeState, makeWorld, quest } from "./testkit";
import type { Recorder } from "./types";

function batches(rec: Recorder): TelemetryBatch[] {
  const out: TelemetryBatch[] = [];
  for (let b = rec.take(); b; b = rec.take()) {
    expect(TelemetryBatch.safeParse(b).success, JSON.stringify(TelemetryBatch.safeParse(b).error?.issues?.slice(0, 3))).toBe(true);
    out.push(b);
  }
  return out;
}
const events = (rec: Recorder): TelemetryEvent[] => batches(rec).flatMap((b) => b.ev);
const of = <E extends TelemetryEvent["e"]>(ev: TelemetryEvent[], e: E) => ev.filter((x): x is Extract<TelemetryEvent, { e: E }> => x.e === e);

describe("begin", () => {
  it("is sent once, when play first begins", () => {
    const d = new Driver(makeState({ mode: "title", guide: null }));
    d.run(2);
    expect(d.rec.take()).toBeNull();
    d.state.mode = "intro";
    d.run(1);
    d.state.mode = "playing";
    d.run(2);
    d.rec.signal({ t: "restart" });
    d.state.tick = 0;
    d.run(2);
    const ev = events(d.rec);
    expect(of(ev, "begin")).toHaveLength(1);
    expect(ev[0]).toEqual({ e: "begin", t: 3 });
  });
});

describe("quest stages", () => {
  const spec = makeSpec([{ id: "q1", types: ["talk", "collect", "defeat"] }, { id: "side", types: ["reach"], main: false }]);

  it("starts, finishes and times each stage, and finishes the quest", () => {
    const s = makeState({ quests: [quest({ id: "q1" }), quest({ id: "side", state: "inactive", main: false })] });
    const d = new Driver(s, spec);
    d.run(10);
    s.quests[0]!.stage = 1;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }]);
    d.run(5);
    s.quests[0]!.stage = 2;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }]);
    d.run(1.5);
    s.quests[0]!.state = "done";
    d.tick([{ t: "quest", quest: "q1", state: "done", text: "" }]);
    const ev = events(d.rec);
    expect(of(ev, "stage").map((e) => [e.q, e.i, e.k, e.n, e.main])).toEqual([["q1", 0, "talk", 1, true], ["q1", 1, "collect", 1, true], ["q1", 2, "defeat", 1, true]]);
    const done = of(ev, "stage_done");
    expect(done.map((e) => [e.i, e.k, e.dt, e.falls, e.n])).toEqual([[0, "talk", 10, 0, 1], [1, "collect", 5, 0, 1], [2, "defeat", 1.5, 0, 1]]);
    expect(of(ev, "quest_done")).toEqual([{ e: "quest_done", t: 16, q: "q1", dt: 16.5, main: true }]);
    expect(JSON.stringify(ev)).not.toMatch(/Title|Do the thing|Go there|well/);
  });

  it("counts falls during a stage", () => {
    const s = makeState({ quests: [quest({ id: "q1" })] });
    const d = new Driver(s, spec);
    d.run(2);
    s.mode = "dead";
    d.tick([{ t: "death", id: 1, kind: "player", ref: "player", x: 10, y: 10 }]);
    d.run(2);
    s.mode = "playing";
    d.tick([{ t: "respawn", x: 10, y: 10 }]);
    d.run(1);
    s.quests[0]!.stage = 1;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }]);
    const ev = events(d.rec);
    expect(of(ev, "stage_done")[0]).toMatchObject({ i: 0, falls: 1 });
    expect(of(ev, "fall")).toHaveLength(1);
  });

  it("tells a failed and retried mission from a finished stage, and counts the tries", () => {
    const m = makeSpec([{ id: "heist", types: ["steal", "drive"] }], true);
    const s = makeState({ areaId: "open", quests: [quest({ id: "heist", state: "inactive", kind: "story" })] });
    const d = new Driver(s, m, makeWorld({ open: { w: 400, h: 400 } }));
    d.run(1);
    s.quests[0]!.state = "active";
    const mev = (state: Extract<SimEvent, { t: "mission" }>["state"]): SimEvent => ({ t: "mission", quest: "heist", state, title: "The Big Heist", text: "", reward: 0 });
    d.tick([mev("started")]);
    d.run(5);
    s.quests[0]!.stage = 1;
    d.tick([{ t: "quest", quest: "heist", state: "advanced", text: "" }]);
    d.run(3);
    s.mode = "failed";
    d.tick([mev("failed")]);
    d.run(1);
    s.mode = "playing";
    d.tick([mev("retry")]);
    d.run(4);
    s.mode = "failed";
    d.tick([mev("failed")]);
    s.mode = "playing";
    s.quests[0]!.state = "inactive";
    s.quests[0]!.stage = 0;
    d.tick([mev("abandoned")]);
    d.run(2);
    s.quests[0]!.state = "active";
    d.tick([mev("started")]);
    d.run(2);
    const ev = events(d.rec);
    expect(of(ev, "stage").map((e) => [e.i, e.n])).toEqual([[0, 1], [1, 1], [1, 2], [0, 2]]);
    expect(of(ev, "stage_done").map((e) => [e.i, e.n, e.dt])).toEqual([[0, 1, 5]]);
    expect(of(ev, "mission").map((e) => [e.s, e.mk, e.i])).toEqual([
      ["started", "story", 0], ["failed", "story", 1], ["retry", "story", 1], ["failed", "story", 1], ["abandoned", "story", 1], ["started", "story", 0],
    ]);
    expect(of(ev, "again").filter((e) => e.what === "mission").map((e) => e.n)).toEqual([2, 3]);
  });

  it("names the last active stage on a fail, retry and abandon seen after the quest reset or went back to the map", () => {
    const m = makeSpec([{ id: "run", types: ["reach", "escort", "drive"] }, { id: "other", types: ["talk"] }], true);
    const s = makeState({ areaId: "open", quests: [quest({ id: "run", state: "inactive", kind: "side" }), quest({ id: "other", main: false })] });
    const d = new Driver(s, m, makeWorld({ open: { w: 400, h: 400 } }));
    const mev = (state: Extract<SimEvent, { t: "mission" }>["state"]): SimEvent => ({ t: "mission", quest: "run", state, title: "", text: "", reward: 0 });
    d.run(1);
    s.quests[0]!.state = "active";
    d.tick([mev("started")]);
    d.run(2);
    s.quests[0]!.stage = 2;
    d.tick([{ t: "quest", quest: "run", state: "advanced", text: "" }]);
    d.run(2);
    s.quests[0]!.state = "inactive";
    s.quests[0]!.stage = 0;
    s.mode = "playing";
    d.tick([mev("failed"), mev("abandoned")]);
    d.run(2);
    s.quests[0]!.state = "active";
    d.tick([mev("started")]);
    d.run(1);
    s.quests[0]!.state = "inactive";
    d.tick([mev("abandoned")]);
    d.run(1);
    d.tick([{ t: "mission", quest: "ghost", state: "abandoned", title: "", text: "", reward: 0 }]);
    const ev = events(d.rec);
    expect(of(ev, "mission").map((e) => [e.q, e.s, e.i])).toEqual([
      ["run", "started", 0], ["run", "failed", 2], ["run", "abandoned", 2], ["run", "started", 0], ["run", "abandoned", 0], ["ghost", "abandoned", undefined],
    ]);
    expect(of(ev, "stage_done").map((e) => e.i)).toEqual([0]);
    expect(of(ev, "stage").filter((e) => e.q === "run").map((e) => [e.i, e.n])).toEqual([[0, 1], [2, 1], [0, 2]]);
  });

  it("forgets the last stages on a restart", () => {
    const m = makeSpec([{ id: "run", types: ["reach", "escort"] }], true);
    const s = makeState({ areaId: "open", quests: [quest({ id: "run", kind: "story", stage: 1 })] });
    const d = new Driver(s, m, makeWorld({ open: { w: 400, h: 400 } }));
    d.run(2);
    d.rec.signal({ t: "restart" });
    s.tick = 0;
    s.quests[0]!.state = "inactive";
    s.quests[0]!.stage = 0;
    d.tick([{ t: "mission", quest: "run", state: "abandoned", title: "", text: "", reward: 0 }]);
    expect(of(events(d.rec), "mission")[0]).not.toHaveProperty("i");
  });
});

describe("reading time", () => {
  const spec = makeSpec([{ id: "q1", types: ["talk", "collect", "defeat"] }]);
  const still = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
  const move = { ...still, moveX: 1 };
  const press = { ...still, buttons: Button.Attack };

  it("is the play from a stage starting to the first movement or button press", () => {
    const s = makeState({ quests: [quest({ id: "q1" })] });
    const d = new Driver(s, spec);
    d.run(2.5, undefined, still);
    d.tick([], move);
    d.run(3, undefined, move);
    s.quests[0]!.stage = 1;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }], move);
    d.run(2, undefined, move);
    s.quests[0]!.stage = 2;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }], still);
    d.run(1, undefined, still);
    d.tick([], press);
    d.run(1, undefined, press);
    s.quests[0]!.state = "done";
    d.tick([{ t: "quest", quest: "q1", state: "done", text: "" }], still);
    const done = of(events(d.rec), "stage_done");
    expect(done.map((e) => [e.i, e.read])).toEqual([[0, 2.5], [1, 0], [2, 1]]);
  });

  it("counts play only, ignores keys pressed outside play, and is the whole stage when no input came", () => {
    const s = makeState({ quests: [quest({ id: "q1" })] });
    const d = new Driver(s, spec);
    d.run(1, undefined, still);
    s.mode = "dialogue";
    d.tick([], still);
    d.run(2, undefined, press);
    d.tick([], still);
    s.mode = "playing";
    d.run(1.5, undefined, still);
    d.tick([], move);
    s.quests[0]!.stage = 1;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }], still);
    d.run(4, undefined, still);
    s.quests[0]!.stage = 2;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }], still);
    const done = of(events(d.rec), "stage_done");
    expect(done[0]).toMatchObject({ i: 0, read: 2.5 });
    expect(done[0]!.dt).toBeGreaterThan(4.5);
    expect(done[1]).toMatchObject({ i: 1, read: 4, dt: 4 });
  });

  it("does not let an input before a stage started count for it, and is absent without input", () => {
    const s = makeState({ quests: [quest({ id: "q1" })] });
    const d = new Driver(s, spec);
    d.run(1, undefined, still);
    d.tick([], move);
    s.quests[0]!.stage = 1;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }], still);
    d.run(3, undefined, still);
    d.tick([], press);
    s.quests[0]!.stage = 2;
    d.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }], still);
    expect(of(events(d.rec), "stage_done").map((e) => e.read)).toEqual([1, 3]);

    const n = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    n.run(2);
    n.state.quests[0]!.stage = 1;
    n.tick([{ t: "quest", quest: "q1", state: "advanced", text: "" }]);
    expect(of(events(n.rec), "stage_done")[0]).not.toHaveProperty("read");
  });
});

describe("falls", () => {
  it("names the enemy that attacked last", () => {
    const s = makeState();
    s.entities = [...s.entities, entity({ id: 7, ref: "marsh_wolf", x: 12, y: 10 }), entity({ id: 8, ref: "bog_archer", x: 30, y: 10 })];
    const d = new Driver(s);
    d.run(1);
    d.tick([{ t: "tell", id: 7, pattern: "lunge", x: 12, y: 10 }]);
    d.run(1);
    d.tick([{ t: "shoot", id: 8, variant: "arrow", x: 30, y: 10, dir: 0 }]);
    s.mode = "dead";
    d.tick([{ t: "player_hurt", dmg: 3, x: 10, y: 10 }, { t: "death", id: 1, kind: "player", ref: "player", x: 10.6, y: 9.2 }]);
    d.run(1);
    const f = of(events(d.rec), "fall");
    expect(f).toEqual([{ e: "fall", t: 2, a: "field", x: 10, y: 9, by: "bog_archer" }]);
  });

  it("knows arrests, pits, spikes, a boss fight and the unknown", () => {
    const tiles = new Array(100 * 60).fill(0);
    tiles[20 * 100 + 40] = Tile.Pit;
    tiles[21 * 100 + 41] = Tile.Hazard;
    const world = makeWorld({ field: { w: 100, h: 60, tiles } });
    const fallAt = (x: number, y: number, extra: (d: Driver) => void = () => {}): string => {
      const d = new Driver(makeState(), makeSpec(), world);
      d.run(1);
      extra(d);
      d.state.mode = "dead";
      d.tick([{ t: "death", id: 1, kind: "player", ref: "player", x, y }]);
      return of(events(d.rec), "fall")[0]!.by;
    };
    expect(fallAt(40.5, 20.5)).toBe("fall");
    expect(fallAt(41.2, 21.7)).toBe("hazard");
    expect(fallAt(70, 30)).toBe("unknown");
    expect(fallAt(70, 30, (d) => (d.state.timeLeft = 0))).toBe("time");
    expect(fallAt(70, 30, (d) => d.tick([{ t: "need", need: "hunger", state: "empty" }]))).toBe("need");
    expect(fallAt(70, 30, (d) => (d.state.boss = { ref: "the_unread", name: "", title: "", hp: 5, maxHp: 10, phase: 0, phases: 2 }))).toBe("the_unread");
    const d = new Driver(makeState());
    d.run(2);
    d.tick([{ t: "busted", cost: 5 }]);
    expect(of(events(d.rec), "fall")[0]).toMatchObject({ by: "law", x: 10, y: 10 });
  });

  it("does not count one knock-down twice, and counts a lost game without a death event", () => {
    const d = new Driver(makeState());
    d.run(1);
    d.state.mode = "dead";
    d.tick([{ t: "death", id: 1, kind: "player", ref: "player", x: 10, y: 10 }]);
    d.run(3);
    d.state.mode = "lost";
    d.tick([{ t: "end", result: "lost", text: "" }]);
    const ev = events(d.rec);
    expect(of(ev, "fall")).toHaveLength(1);
    expect(of(ev, "end")).toEqual([{ e: "end", t: 4, r: "lost", played: 4, falls: 1 }]);
    const e = new Driver(makeState({ timeLeft: 0 }));
    e.run(1);
    e.state.mode = "lost";
    e.tick([{ t: "end", result: "lost", text: "Time ran out." }]);
    const ev2 = events(e.rec);
    expect(of(ev2, "fall").map((f) => f.by)).toEqual(["time"]);
    expect(of(ev2, "end")[0]).toMatchObject({ falls: 1 });
  });
});

describe("boss attempts", () => {
  it("one event per attempt: lost, left, won; again from the second", () => {
    const s = makeState();
    const d = new Driver(s);
    const bar = (hp: number, phase = 0) => (s.boss = { ref: "the_unread", name: "The Unread", title: "", hp, maxHp: 100, phase, phases: 3 });
    d.run(1);
    bar(100);
    d.run(5);
    bar(60, 1);
    d.run(5);
    s.mode = "dead";
    d.tick([{ t: "death", id: 1, kind: "player", ref: "player", x: 10, y: 10 }]);
    d.run(2);
    s.boss = null;
    s.mode = "playing";
    d.tick([{ t: "respawn", x: 10, y: 10 }]);
    d.run(3);
    bar(100);
    d.run(4);
    bar(80);
    d.run(1);
    s.boss = null;
    d.run(2);
    bar(100);
    d.run(2);
    bar(10, 2);
    d.run(2);
    d.tick([{ t: "boss", ref: "the_unread", state: "defeated", phase: 2, bark: "" }]);
    d.run(2);
    const ev = events(d.rec);
    expect(of(ev, "boss").map((e) => [e.n, e.r, e.dt, e.hp, e.phase])).toEqual([[1, "lost", 10, 60, 1], [2, "left", 5, 80, 0], [3, "won", 4, 0, 2]]);
    expect(of(ev, "again").filter((e) => e.what === "boss").map((e) => e.n)).toEqual([2, 3]);
    expect(of(ev, "fall")[0]).toMatchObject({ by: "the_unread", boss: "the_unread" });
  });

  it("a hidden page does not end the attempt; restart leaves it", () => {
    const s = makeState();
    const d = new Driver(s);
    d.run(1);
    s.boss = { ref: "the_unread", name: "", title: "", hp: 50, maxHp: 100, phase: 0, phases: 1 };
    d.run(3);
    d.rec.signal({ t: "hidden" });
    d.rec.signal({ t: "visible" });
    d.run(1);
    d.rec.signal({ t: "restart" });
    const ev = events(d.rec);
    expect(of(ev, "quit")[0]).toMatchObject({ boss: "the_unread", played: 4 });
    expect(of(ev, "boss").map((e) => e.r)).toEqual(["left"]);
  });
});

describe("stuck", () => {
  const spec = makeSpec([{ id: "q1", types: ["reach"] }]);
  it("idle in one place: first at stuckFirst, then doubling windows; the guide target goes along", () => {
    const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    d.run(RECORD.stuckFirst + RECORD.stuckFirst * 2 + 5);
    const st = of(events(d.rec), "stuck");
    expect(st.map((e) => [e.how, e.dt])).toEqual([["idle", RECORD.stuckFirst], ["idle", RECORD.stuckFirst * 2]]);
    expect(st[0]).toMatchObject({ a: "field", x: 10, y: 10, gx: 80, gy: 40, q: "q1", i: 0, k: "reach" });
  });

  it("a player who leaves in the middle of a stall leaves the open part in the trace, before the quit", () => {
    const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    d.run(RECORD.stuckFirst + 40);
    d.rec.signal({ t: "hidden", how: "closed" });
    const ev = events(d.rec);
    expect(of(ev, "stuck").map((e) => e.dt)).toEqual([RECORD.stuckFirst, 40]);
    expect(ev.map((e) => e.e).slice(-2)).toEqual(["stuck", "quit"]);
    const e = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    e.run(RECORD.stuckFirst - 5);
    e.rec.signal({ t: "hidden", how: "closed" });
    expect(of(events(e.rec), "stuck")).toHaveLength(0);
    const f = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    f.run(RECORD.stuckFirst + RECORD.stuckTail - 5);
    f.rec.signal({ t: "hidden", how: "closed" });
    expect(of(events(f.rec), "stuck")).toHaveLength(1);
  });

  it("progress resets the clock; dialogue, menus, a hidden page and a boss fight do not count", () => {
    const s = makeState({ quests: [quest({ id: "q1" })] });
    const d = new Driver(s, spec);
    d.run(40);
    d.tick([{ t: "pickup", item: "coin", n: 1, x: 0, y: 0 }]);
    d.run(40);
    s.mode = "dialogue";
    d.run(100);
    s.mode = "menu";
    d.run(100);
    s.mode = "playing";
    d.rec.signal({ t: "hidden" });
    d.run(100);
    d.rec.signal({ t: "visible" });
    s.boss = { ref: "b", name: "", title: "", hp: 9, maxHp: 9, phase: 0, phases: 1 };
    d.run(100);
    s.boss = null;
    d.run(2);
    expect(of(events(d.rec), "stuck")).toHaveLength(0);
    d.run(RECORD.stuckFirst);
    expect(of(events(d.rec), "stuck")).toHaveLength(1);
  });

  it("circling, far and wander from the positions over the window", () => {
    const run = (move: (i: number, d: Driver) => void, elsewhere = false) => {
      const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
      if (elsewhere) d.state.guide!.target!.area = "cave";
      d.run(RECORD.stuckFirst + 1, (i) => move(i, d));
      return of(events(d.rec), "stuck")[0]?.how;
    };
    expect(run((i, d) => Object.assign(d.me, { x: 10 + 4 * Math.cos(i / 20), y: 10 + 4 * Math.sin(i / 20) }))).toBe("circling");
    expect(run((i, d) => Object.assign(d.me, { x: 10 + ((i / 10) % 20), y: 10 + ((i / 30) % 8) }))).toBe("far");
    expect(run((i, d) => Object.assign(d.me, { x: 10 + (i / 20), y: 30 }), true)).toBe("wander");
    expect(run((i, d) => Object.assign(d.me, { x: 10 + (i / 40), y: 39 }))).toBe("wander");
  });

  const still = { ...NO_INPUT };
  const push = { ...NO_INPUT, moveX: 1 };

  it("walking into a wall is pushing, leaving the keyboard is idle", () => {
    const run = (held: number) => {
      const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
      d.run(held, undefined, push);
      d.run(RECORD.stuckFirst + 1 - held, undefined, still);
      return of(events(d.rec), "stuck")[0]!;
    };
    expect(run(RECORD.stuckFirst).how).toBe("pushing");
    expect(run(RECORD.stuckFirst).mv).toBeGreaterThan(95);
    expect(run(10).how).toBe("idle");
    expect(run(10).mv).toBeGreaterThan(15);
    expect(run(0)).toMatchObject({ how: "idle", mv: 0 });
    expect(run(0)).not.toHaveProperty("p");
  });

  it("names the actions pressed most during the spell, and starts over with the next one", () => {
    const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    const press = (buttons: number, n: number) => {
      for (let k = 0; k < n; k++) {
        d.tick([], { ...NO_INPUT, buttons });
        d.tick([], still);
      }
    };
    press(Button.Dash, 9);
    d.tick([{ t: "pickup", item: "coin", n: 1, x: 0, y: 0 }], still);
    press(Button.Jump, 5);
    press(Button.Interact, 8);
    press(Button.Attack, 3);
    press(Button.Item, 1);
    press(Button.Sneak, 2);
    d.run(RECORD.stuckFirst + 2, undefined, still);
    press(Button.Reload, 1);
    d.run(RECORD.stuckFirst * 2 + 2, undefined, still);
    const st = of(events(d.rec), "stuck");
    expect(st.map((e) => e.p)).toEqual([["interact", "jump", "attack", "sneak"], ["reload"]]);
  });

  it("says where the guide pointed when that is another area", () => {
    const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    d.state.guide!.target = { area: "cave", x: 7.6, y: 3, label: "the cave" };
    d.run(RECORD.stuckFirst + 1);
    expect(of(events(d.rec), "stuck")[0]).toMatchObject({ a: "field", gx: 7, gy: 3, ga: "cave" });
    const e = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    e.run(RECORD.stuckFirst + 1);
    expect(of(events(e.rec), "stuck")[0]).not.toHaveProperty("ga");
  });

  it("no objective, no stuck", () => {
    const d = new Driver(makeState({ guide: null }), spec);
    d.run(200);
    expect(of(events(d.rec), "stuck")).toHaveLength(0);
  });
});

describe("again", () => {
  it("counts re-entered areas, and open-world districts instead of the open area", () => {
    const s = makeState();
    const d = new Driver(s, makeSpec(), makeWorld({ field: { w: 50, h: 50 }, cave: { w: 50, h: 50 } }));
    for (const a of ["cave", "field", "cave", "field"]) {
      d.run(1);
      s.areaId = a;
    }
    d.run(1);
    expect(of(events(d.rec), "again").map((e) => [e.id, e.n])).toEqual([["field", 2], ["cave", 2], ["field", 3]]);

    const o = makeState({ areaId: "open" });
    o.open = { region: "docks" } as NonNullable<typeof o.open>;
    const e = new Driver(o, makeSpec([], true), makeWorld({ open: { w: 400, h: 400 }, shop_1: { w: 10, h: 10 } }));
    for (const [area, region] of [["shop_1", "docks"], ["open", "docks"], ["open", "hills"], ["open", "docks"], ["shop_1", "docks"]] as const) {
      e.run(1);
      o.areaId = area;
      o.open.region = region;
    }
    e.run(1);
    expect(of(events(e.rec), "again").map((x) => [x.id, x.n])).toEqual([["docks", 2], ["shop_1", 2]]);
  });
});

describe("signals", () => {
  it("help, quit, resume and restart; wall time stops while hidden", () => {
    const s = makeState({ quests: [quest({ id: "q1" })] });
    const d = new Driver(s, makeSpec([{ id: "q1", types: ["talk"] }]));
    d.run(3);
    d.rec.signal({ t: "help" });
    d.rec.signal({ t: "hidden" });
    d.rec.signal({ t: "hidden" });
    d.run(10);
    d.rec.signal({ t: "visible" });
    d.run(2);
    d.rec.signal({ t: "restart" });
    s.tick = 0;
    d.run(2);
    const ev = events(d.rec);
    expect(ev.filter((e) => ["help", "quit", "resume", "restart"].includes(e.e))).toEqual([
      { e: "help", t: 3, a: "field", q: "q1", i: 0, k: "talk" },
      { e: "quit", t: 3, a: "field", played: 3, q: "q1", i: 0, k: "talk", x: 10, y: 10 },
      { e: "resume", t: 3, a: "field", played: 3, q: "q1", i: 0, k: "talk" },
      { e: "restart", t: 5, q: "q1", i: 0, k: "talk" },
    ]);
    expect(of(ev, "stage").map((e) => e.n)).toEqual([1, 2]);
    expect(of(ev, "again")).toEqual([{ e: "again", t: 5, what: "area", id: "field", n: 2 }]);
  });

  it("device and rebound signals reach the batch", () => {
    const d = new Driver(makeState());
    d.run(2);
    d.rec.signal({ t: "device", inp: "gamepad", cam: "chase" });
    d.rec.signal({ t: "rebound", actions: ["jump", "jump", "Not An Id", "dash"] });
    const b = d.rec.take()!;
    expect(b).toMatchObject({ inp: "gamepad", cam: "chase", rebound: ["jump", "dash"] });
    d.run(2);
    expect(d.rec.take()!.rebound).toBeUndefined();
  });
});

describe("before play begins", () => {
  it("gives no batch, so begin always travels in the first one", () => {
    const d = new Driver(makeState({ mode: "title" }));
    d.rec.signal({ t: "rebound", actions: ["jump"] });
    d.rec.signal({ t: "fault", why: "renderer_failed" });
    d.rec.signal({ t: "paused", on: false, seconds: 9 });
    d.run(3);
    expect(d.rec.take()).toBeNull();
    d.state.mode = "playing";
    d.tick();
    const [first] = batches(d.rec);
    expect(first).toMatchObject({ seq: 0, rebound: ["jump"] });
    expect(first!.ev.map((e) => e.e)).toEqual(["fault", "begin"]);
    expect(first!.menu).toBeUndefined();
  });
});

describe("what the page tells", () => {
  const spec = makeSpec([{ id: "q1", types: ["talk"] }]);
  const started = () => {
    const d = new Driver(makeState({ quests: [quest({ id: "q1" })] }), spec);
    d.run(2);
    return d;
  };

  it("a pause and a panel are told once they end, and add up in menu", () => {
    const d = started();
    d.rec.signal({ t: "paused", on: true });
    expect(of(events(d.rec), "ui")).toHaveLength(0);
    d.rec.signal({ t: "paused", on: false, seconds: 12.34 });
    d.rec.signal({ t: "ui", w: "help", on: true });
    d.rec.signal({ t: "ui", w: "help", on: false, seconds: 3 });
    const [b] = batches(d.rec);
    expect(of(b!.ev, "ui")).toEqual([{ e: "ui", t: 2, w: "pause", dt: 12.3 }, { e: "ui", t: 2, w: "help", dt: 3 }]);
    expect(b!.menu).toBe(15.3);
    d.run(2);
    expect(batches(d.rec)[0]!.menu).toBeUndefined();
  });

  it("a fault says where and in which objective it happened", () => {
    const d = started();
    d.rec.signal({ t: "fault", why: "webgl_lost" });
    expect(of(events(d.rec), "fault")).toEqual([{ e: "fault", t: 2, why: "webgl_lost", a: "field", q: "q1", i: 0, k: "talk" }]);
  });

  it("a quit says how the page went away, and the hidden time goes to hid", () => {
    const d = started();
    d.rec.signal({ t: "hidden", how: "hidden" });
    expect(of(events(d.rec), "quit")[0]).toMatchObject({ how: "hidden", x: 10, y: 10 });
    d.rec.signal({ t: "visible", seconds: 61 });
    const [b] = batches(d.rec);
    expect(b!.hid).toBe(61);
    expect(of(b!.ev, "resume")[0]).not.toHaveProperty("how");
  });

  it("lost batches add up until the next batch", () => {
    const d = started();
    d.rec.signal({ t: "lost", n: 1 });
    d.rec.signal({ t: "lost", n: 2 });
    expect(batches(d.rec)[0]!.lost).toBe(3);
    d.run(2);
    expect(batches(d.rec)[0]!.lost).toBeUndefined();
  });

  it("the screen class goes on every batch, the load class on the first; a new camera is an event", () => {
    const d = new Driver(makeState());
    d.rec.signal({ t: "device", scr: "l", load: "slow", cam: "overhead" });
    d.run(2);
    d.rec.signal({ t: "device", cam: "overhead" });
    d.rec.signal({ t: "device", cam: "first", scr: "s" });
    const [a] = batches(d.rec);
    expect(a).toMatchObject({ scr: "s", load: "slow", cam: "first" });
    expect(of(a!.ev, "cam")).toEqual([{ e: "cam", t: 2, to: "first" }]);
    d.run(2);
    const [b] = batches(d.rec);
    expect(b!.scr).toBe("s");
    expect(b).not.toHaveProperty("load");
  });

  it("a probe play is marked on every batch", () => {
    const rec = createRecorder({ spec, world: makeWorld(), header: { ...HEADER, probe: true } });
    const s = makeState();
    for (let i = 0; i < 120; i++) {
      s.tick++;
      rec.frame(s, [], 1000 / 60);
    }
    expect(rec.take()!.probe).toBe(true);
  });
});

describe("panels the simulation shows", () => {
  it("one ui event per closed panel, with the time it was open", () => {
    const s = makeState();
    s.open = { region: "", menu: null, vehicle: null } as unknown as NonNullable<typeof s.open>;
    const d = new Driver(s, makeSpec([], true));
    d.run(1);
    const show = (menu: "map" | "inventory" | "craft" | "weapons" | null, seconds: number) => {
      s.mode = menu ? "menu" : "playing";
      s.open!.menu = menu;
      d.run(seconds);
    };
    show("map", 4);
    show("inventory", 2);
    show(null, 1);
    show("craft", 3);
    show("weapons", 1);
    show(null, 1);
    s.mode = "shop";
    d.run(5);
    s.mode = "playing";
    d.run(1);
    const [b] = batches(d.rec);
    const ui = of(b!.ev, "ui");
    expect(ui.map((e) => e.w)).toEqual(["map", "bag", "craft", "wheel", "shop"]);
    [4, 2, 3, 1, 5].forEach((want, i) => expect(ui[i]!.dt).toBeCloseTo(want, 0));
    expect(b!.menu).toBeCloseTo(15, 0);
  });
});

describe("idle time", () => {
  const still = { ...NO_INPUT };
  const move = { ...NO_INPUT, moveX: 1 };

  it("counts only stretches of ten seconds or more without input", () => {
    const d = new Driver(makeState());
    d.run(1, undefined, move);
    d.run(8, undefined, still);
    d.run(1, undefined, move);
    expect(batches(d.rec)[0]!.idle).toBeUndefined();
    d.run(14, undefined, still);
    d.tick([], { ...NO_INPUT, buttons: Button.Jump });
    expect(batches(d.rec)[0]!.idle).toBeCloseTo(14, 0);
  });

  it("goes on over a flush, and stops for dialogue and a hidden page", () => {
    const d = new Driver(makeState());
    d.run(12, undefined, still);
    expect(batches(d.rec)[0]!.idle).toBeCloseTo(12, 0);
    d.run(3, undefined, still);
    expect(batches(d.rec)[0]!.idle).toBeCloseTo(3, 0);
    d.state.mode = "dialogue";
    d.run(30, undefined, still);
    d.state.mode = "playing";
    d.run(8, undefined, still);
    d.rec.signal({ t: "hidden" });
    d.rec.signal({ t: "visible", seconds: 100 });
    d.run(8, undefined, still);
    expect(batches(d.rec)[0]!.idle).toBeUndefined();
  });
});

describe("path", () => {
  it("is the player's tile every five seconds, by area", () => {
    const s = makeState();
    const d = new Driver(s, makeSpec(), makeWorld({ field: { w: 100, h: 60 }, cave: { w: 40, h: 40 } }));
    d.run(14, () => (d.me.x += 1 / 60));
    s.areaId = "cave";
    d.run(6);
    const path = batches(d.rec)[0]!.path!;
    expect(path.map((p) => [p.a, p.p.length])).toEqual([["field", 9], ["cave", 3]]);
    const [t0, x0, y0, t1, x1] = path[0]!.p;
    expect([t0, x0, y0]).toEqual([0, 10, 10]);
    expect(t1! - t0!).toBe(5);
    expect(x1! - x0!).toBe(5);
  });

  it("is thinned evenly to the limits and follows the vehicle", () => {
    const areas = Object.fromEntries(["a", "b", "c", "d", "e", "f"].map((id) => [id, { w: 100, h: 60 }]));
    const s = makeState({ areaId: "a" });
    s.open = { region: "", menu: null, vehicle: { entity: 5, ref: "van" } } as unknown as NonNullable<typeof s.open>;
    s.entities = [...s.entities, entity({ id: 5, kind: "vehicle", ref: "van", x: 50, y: 20 })];
    const d = new Driver(s, makeSpec([], true), makeWorld(areas));
    for (const a of Object.keys(areas)) {
      s.areaId = a;
      d.run(100);
    }
    const b = d.rec.take()!;
    expect(TelemetryBatch.safeParse(b).success).toBe(true);
    expect(b.path!.length).toBeLessThanOrEqual(TELEMETRY_LIMITS.pathAreas);
    const points = b.path!.reduce((n, p) => n + p.p.length / 3, 0);
    expect(points).toBe(TELEMETRY_LIMITS.pathPoints);
    expect(b.path![0]!.p.slice(1, 3)).toEqual([50, 20]);
  });
});

describe("what was used and what hurt", () => {
  it("seconds per vehicle, uses per weapon, damage per source", () => {
    const s = makeState();
    s.open = { region: "", menu: null, vehicle: { entity: 5, ref: "van" } } as unknown as NonNullable<typeof s.open>;
    s.entities = [...s.entities, entity({ id: 5, kind: "vehicle", ref: "van" }), entity({ id: 7, ref: "marsh_wolf", x: 40, y: 40 })];
    const d = new Driver(s, makeSpec([], true));
    d.run(6);
    s.open!.vehicle = null;
    d.run(2);
    const swing = (id: number, weapon: string): SimEvent => ({ t: "attack", id, weapon, kind: "melee_swing", x: 0, y: 0, dir: 0, combo: 0 });
    d.tick([swing(1, "pistol"), { t: "shoot", id: 90, variant: "pistol", x: 0, y: 0, dir: 0 }]);
    d.tick([swing(1, "pistol"), swing(1, "bat"), swing(7, "marsh_wolf"), swing(1, "")]);
    d.tick([{ t: "player_hurt", dmg: 3, x: 10, y: 10, src: 7 }, { t: "player_hurt", dmg: 2, x: 10, y: 10, src: 7 }]);
    d.tick([{ t: "player_hurt", dmg: 4, x: 10, y: 10, src: 0 }]);
    const [b] = batches(d.rec);
    expect(b!.veh!.van).toBeCloseTo(6, 0);
    expect(b!.wpn).toEqual({ pistol: 2, bat: 1 });
    expect(b!.dmg).toEqual({ marsh_wolf: 5, unknown: 4 });
  });

  it("damage from the ground is named by the ground, and only the most used keys are kept", () => {
    const tiles = new Array(100 * 60).fill(0);
    tiles[10 * 100 + 10] = Tile.Hazard;
    const d = new Driver(makeState(), makeSpec(), makeWorld({ field: { w: 100, h: 60, tiles } }));
    d.run(1);
    d.tick([{ t: "player_hurt", dmg: 1, x: 10.5, y: 10.5 }]);
    for (let k = 0; k < 30; k++) for (let n = 0; n <= k; n++) d.tick([{ t: "attack", id: 1, weapon: `w${k}`, kind: "x", x: 0, y: 0, dir: 0, combo: 0 }]);
    const [b] = batches(d.rec);
    expect(b!.dmg).toEqual({ hazard: 1 });
    expect(Object.keys(b!.wpn!)).toHaveLength(TELEMETRY_LIMITS.useKeys);
    expect(b!.wpn!.w29).toBe(30);
    expect(b!.wpn).not.toHaveProperty("w0");
  });
});

describe("per-batch counters", () => {
  it("presses per action are rising edges", () => {
    const d = new Driver(makeState());
    d.run(1);
    const held = [Button.Jump, Button.Jump, 0, Button.Jump | Button.Attack, Button.Attack, Button.Interact, 0, Button.Sneak];
    for (const b of held) d.rec.input({ ...NO_INPUT, buttons: b });
    expect(d.rec.take()!.acts).toEqual({ jump: 2, attack: 1, interact: 1, sneak: 1 });
  });

  it("frame-rate buckets count seconds while playing and visible", () => {
    const d = new Driver(makeState());
    d.run(0.1);
    for (let i = 0; i < 120; i++) {
      d.state.tick++;
      d.rec.frame(d.state, [], 1000 / 30);
    }
    for (let i = 0; i < 20; i++) {
      d.state.tick++;
      d.rec.frame(d.state, [], 100);
    }
    d.state.mode = "dialogue";
    for (let i = 0; i < 100; i++) {
      d.state.tick++;
      d.rec.frame(d.state, [], 100);
    }
    expect(d.rec.take()!.fps).toEqual([2, 0, 4, 0, 0]);
  });

  it("the grid samples the player once a second on cells sized to the area", () => {
    const d = new Driver(makeState(), makeSpec(), makeWorld({ field: { w: 200, h: 60 } }));
    d.run(10, (i) => (d.me.x = i < 300 ? 10 : 100));
    const g = d.rec.take()!.grid!;
    expect(g).toHaveLength(1);
    expect(g[0]).toMatchObject({ a: "field", cs: 5, w: 40, h: 12 });
    const cells = new Map<number, number>();
    for (let k = 0; k < g[0]!.c.length; k += 2) cells.set(g[0]!.c[k]!, g[0]!.c[k + 1]!);
    expect(cells.get(2 * 40 + 2)! + cells.get(2 * 40 + 20)!).toBe(10);
    expect(cells.get(2 * 40 + 20)).toBe(5);
  });
});

describe("batches", () => {
  it("nothing to send from an idle tab; played and wall per batch", () => {
    const d = new Driver(makeState({ mode: "title", guide: null }));
    d.run(5);
    expect(d.rec.take()).toBeNull();
    d.state.mode = "playing";
    d.run(30);
    const b = d.rec.take()!;
    expect(b).toMatchObject({ seq: 0, played: 30, wall: 35 });
    d.run(0.5);
    expect(d.rec.take()).toBeNull();
    d.run(1);
    expect(d.rec.take()).toMatchObject({ seq: 1, played: 1.5, ev: [] });
  });

  it("stops for good after the session's last allowed batch", () => {
    const d = new Driver(makeState());
    let n = 0;
    for (let k = 0; k < 420; k++) {
      d.run(1);
      if (d.rec.take()) n++;
    }
    expect(n).toBe(400);
    d.rec.signal({ t: "help" });
    expect(d.rec.take()).toBeNull();
  });

  it("a flood of events and cells still gives valid batches within the limits, losing the cheapest first", () => {
    const areas: Record<string, { w: number; h: number }> = {};
    for (let a = 0; a < 10; a++) areas[`area_${a}`] = { w: 3000, h: 3000 };
    const s = makeState({ areaId: "area_0", quests: [quest({ id: "q_with_a_rather_long_identifier_for_size_tests" })] });
    const d = new Driver(s, makeSpec([{ id: "q_with_a_rather_long_identifier_for_size_tests", types: ["collect"] }]), makeWorld(areas));
    for (let k = 0; k < 4000; k++) {
      s.areaId = `area_${k % 10}`;
      const me = d.me;
      me.x = (k * 97) % 3000;
      me.y = (k * 61) % 3000;
      d.run(1);
      if (k % 50 === 0) d.rec.signal({ t: "help" });
    }
    s.mode = "dead";
    d.tick([{ t: "death", id: 1, kind: "player", ref: "player", x: 5, y: 5 }]);
    const out = batches(d.rec);
    expect(out.length).toBeGreaterThan(1);
    for (const b of out) {
      expect(JSON.stringify(b).length).toBeLessThanOrEqual(24_000);
      expect(b.ev.length).toBeLessThanOrEqual(240);
      expect((b.grid ?? []).length).toBeLessThanOrEqual(6);
    }
    const ev = out.flatMap((b) => b.ev);
    expect(of(ev, "fall")).toHaveLength(1);
    expect(of(ev, "begin")).toHaveLength(1);
    expect(of(ev, "help").length).toBe(80);
    expect(of(ev, "again").length).toBeLessThan(4000);
  });
});
