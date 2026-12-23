import { describe, expect, it } from "vitest";
import { endedAt, gotPast, sessionFacts } from "./facts";
import { boss, done, fall, fault, help, map, mission, quit, stage, stuck, trace } from "./testkit";

describe("the facts of one session", () => {
  it("follows one objective from its start to its end", () => {
    const s = sessionFacts(trace([stage(10), stuck(60, 45), help(70), map(75), fall(90, "ogre"), stuck(150, 60), done(200, 190), stage(200, { i: 2, k: "defeat" }), quit(230, { i: 2, k: "defeat" })]));
    const o = s.objectives.get("letters#1")!;
    expect(o).toMatchObject({ started: 10, finished: 200, seconds: 190, stuckSeconds: 105, help: 1, map: 1, main: true });
    expect(o.falls.map((f) => f.by)).toEqual(["ogre"]);
    expect(gotPast(o)).toBe(true);
    expect(s.last).toBe("letters#2");
    expect(endedAt(s, "letters#2")).toBe(true);
    expect(endedAt(s, "letters#1")).toBe(false);
  });

  it("keeps the main objective current when a side quest begins", () => {
    const s = sessionFacts(trace([stage(10), stage(12, { q: "side", i: 0, k: "collect", main: undefined }), quit(40)]));
    expect(s.last).toBe("letters#1");
  });

  it("adds up a boss over its attempts", () => {
    const s = sessionFacts(trace([stage(5, { i: 2, k: "defeat" }), boss(40, 1), boss(90, 2, "lost", { hp: 35, phase: 1 }), boss(150, 3, "left", { hp: 80 }), quit(160)]));
    expect(s.bosses.get("warden")).toMatchObject({ attempts: 3, won: false, left: true, bestHp: 35, phase: 2, seconds: 90, at: "letters#2" });
  });

  it("counts mission fails and a mission given up after one", () => {
    const s = sessionFacts(trace([stage(5), mission(20, "failed"), mission(21, "retry"), mission(40, "failed"), mission(45, "abandoned")]));
    expect(s.objectives.get("letters#1")).toMatchObject({ fails: 2, retries: 1, abandoned: true });
    expect(sessionFacts(trace([stage(5), mission(45, "abandoned")])).objectives.get("letters#1")!.abandoned).toBe(false);
  });

  it("says how the play ended and what its last minute held", () => {
    const s = sessionFacts(trace([stage(10), fall(20, "ogre"), stuck(150, 90), help(160), quit(170)]));
    expect(s).toMatchObject({ how: "closed", endTime: 170, endPlace: { area: "fen", x: 41, y: 12 }, lastMinute: ["a stall", "help opened"] });
    expect(sessionFacts(trace([stage(10), quit(20, { how: "hidden" }), { e: "resume", t: 25 }])).how).toBeNull();
  });

  it("reads totals, classes and a fault that came before play began", () => {
    const t = trace([], { began: false, fps: [30, 10, 0, 0, 60], load: "very_slow", missing: 2, lost: 1, b: [{ q: 0, ev: [{ e: "fault", t: 0, why: "renderer_failed" }] }] });
    expect(sessionFacts(t)).toMatchObject({ began: false, fps: "slideshow", load: "very_slow", missing: 2, lost: 1, last: null, faults: [{ why: "renderer_failed", t: 0, at: null }] });
  });
});
