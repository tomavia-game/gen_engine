import { describe, expect, it } from "vitest";
import type { BuiltWorld, Issue, PlaytestResult, VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { outrankSolver, type Replay } from "./outrank";

const spec = FIXTURES.top_lanternfox!;
const win = spec.win.ref;
const run = (o: Partial<PlaytestResult> = {}): PlaytestResult => ({
  seed: 7, skill: "mid", outcome: "won", seconds: 412, deaths: 0, kills: 3, damageTaken: 0, questsDone: [win], regionsVisited: [], bossFights: {}, ...o,
});
const claim = (code: string, message: string): Issue => ({ code, severity: "error", path: "win", message });
const SOFT = claim("progress.softlock", `The game can become unwinnable: after talk to ode → talk to ode, stage 2 of ${win} (collect x) is never completed ← x is never obtained in any order of play.`);
const UNREACH = claim("win.unreachable", `The win condition (quest ${win}) can never be met: stage 3 of ${win} (talk ode) is never completed.`);
const report = (issues: Issue[], playtests: PlaytestResult[]): VerifyReport => ({ ok: false, issues, playtests, balance: {}, checklist: [], ms: 0 });
const world = () => ({}) as BuiltWorld;
const replay = (driven: boolean, completed: boolean): Replay & { calls: unknown[] } => {
  const calls: unknown[] = [];
  const f = ((_s, _w, seed, target) => { calls.push({ seed, target }); return { driven, completed, steps: ["talk to ode", "talk to ode"], seconds: 33, note: completed ? "stage 2 completed" : "not completed" }; }) as Replay & { calls: unknown[] };
  f.calls = calls;
  return f;
};
const codes = (r: VerifyReport) => r.issues.map((i) => `${i.code}:${i.severity}`);

describe("the sim outranks the solver when every whole run won", () => {
  it("win.unreachable becomes a warning carrying the claim, the seed and the time", () => {
    const r = report([UNREACH], [run(), run({ seed: 8 })]);
    outrankSolver(spec, r, world, replay(false, false));
    expect(codes(r)).toEqual(["verify.solver_disagrees:warn"]);
    expect(r.issues[0]!.message).toMatch(/seed 7, 412 s, 2 runs/);
    expect(r.issues[0]!.message).toContain(UNREACH.message);
  });

  it("does not when one whole run did not win, or the named quest was not completed", () => {
    const lost = report([UNREACH], [run(), run({ seed: 8, outcome: "timeout" })]);
    outrankSolver(spec, lost, world);
    expect(codes(lost)).toEqual(["win.unreachable:error"]);
    const notDone = report([UNREACH], [run({ questsDone: [] })]);
    outrankSolver(spec, notDone, world);
    expect(codes(notDone)).toEqual(["win.unreachable:error"]);
  });

  it("a run replayed from the boss or a human-profile run is not a whole run", () => {
    const r = report([UNREACH], [run({ from: "boss" })]);
    outrankSolver(spec, r, world);
    expect(codes(r)).toEqual(["win.unreachable:error"]);
  });

  it("progress.softlock is outranked only when the solver's path played in the sim completes the stage", () => {
    const f = replay(true, true);
    const r = report([SOFT], [run()]);
    outrankSolver(spec, r, world, f);
    expect(f.calls).toEqual([{ seed: 7, target: { quest: win, stage: 1 } }]);
    expect(codes(r)).toEqual(["verify.solver_disagrees:warn"]);
    expect(r.issues[0]!.message).toContain("talk to ode → talk to ode");
    expect(r.issues[0]!.message).toMatch(/played in the sim \(seed 7, 33 s\)/);
  });

  it("a real order-of-play softlock the bot never walked into stands, though every run won", () => {
    const real = report([SOFT], [run()]);
    outrankSolver(spec, real, world, replay(true, false));
    expect(codes(real)).toEqual(["progress.softlock:error"]);
    const undriven = report([SOFT], [run()]);
    outrankSolver(spec, undriven, world, replay(false, true));
    expect(codes(undriven)).toEqual(["progress.softlock:error"]);
  });

  it("1a: a claim on another quest is downgraded only when every winning run completed that quest, and never falls back to the win quest", () => {
    const two = structuredClone(spec);
    two.quests.push({ ...structuredClone(two.quests[0]!), id: "lamp_errand", main: true, auto: false });
    const never = (): Issue => ({ code: "quest.stage_unreachable", severity: "error", path: "quests[1]", message: "Quest lamp_errand never starts: nothing starts it." });
    // The bots won and completed the win quest, not lamp_errand: the claim stands.
    const kept = report([never()], [run()]);
    outrankSolver(two, kept, world);
    expect(codes(kept)).toEqual(["quest.stage_unreachable:error"]);
    // A run that completed lamp_errand disproves it.
    const done = report([never()], [run({ questsDone: [win, "lamp_errand"] })]);
    outrankSolver(two, done, world);
    expect(codes(done)).toEqual(["verify.solver_disagrees:warn"]);
    // "quest x never progresses" with no path to a quest: no target, the claim stands.
    const lost = report([{ code: "quest.stage_unreachable", severity: "error", path: "", message: `quest ${win} never progresses` }], [run()]);
    outrankSolver(two, lost, world);
    expect(codes(lost)).toEqual(["quest.stage_unreachable:error"]);
    // A win claim that names no quest it can identify stands too.
    const vague = report([claim("win.unreachable", "The win condition (flag lamps_lit) can never be met: no order of play reaches it.")], [run()]);
    outrankSolver(two, vague, world);
    expect(codes(vague)).toEqual(["win.unreachable:error"]);
  });
});
