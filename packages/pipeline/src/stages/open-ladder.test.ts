import { describe, expect, it } from "vitest";
import { districtAt, parseSpec, type GameSpec, type Issue, type PlaytestResult, type VerifyReport } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { settleFinale } from "../compile/open/seals";
const REGIONAL = FIXTURES.top_lanternfox!;
import { buildWorld, checkOpenWorld } from "@gen/worldgen";
import { dropUnplayed, finaleHome, settleSamePlace, finaleStuckOnWay, missionFaults, openStep, openVerdict, openWayStep, stripStatic, surePath } from "./open-ladder";
import { choiceFix, gateFix, pylonFix, settleCounts, winFix } from "./repair";
import { diffSpecs } from "../revise/diff";
import { staticCheck } from "@gen/verify";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const row = (quest: string, outcome: PlaytestResult["outcome"] = "won"): PlaytestResult => ({
  seed: 1, skill: "mid", outcome, seconds: 10, deaths: 0, kills: 0, damageTaken: 0, questsDone: outcome === "won" ? [quest] : [], regionsVisited: [], bossFights: {},
});
const report = (playtests: PlaytestResult[], issues: Issue[] = []): VerifyReport => ({ ok: false, issues, playtests, checklist: [], balance: {} }) as unknown as VerifyReport;
const stuck = (spec: GameSpec, quest: string, stage: number): Issue => {
  const qi = spec.quests.findIndex((q) => q.id === quest);
  return { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi}].stages[${stage}]`, message: `Mission "x" (${quest}, story, seed 1) is stuck.` };
};
const story = (s: GameSpec) => s.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").map((q) => q.id);

describe("open-world verdict", () => {
  it("passes only when every story mission and the finale were won, and never with no playtests", () => {
    const s = city();
    expect(openVerdict(s, report([])).pass).toBe(false);
    expect(openVerdict(s, report(story(s).slice(0, -1).map((q) => row(q)))).unproven).toEqual(["m6_finale"]);
    expect(openVerdict(s, report(story(s).map((q) => row(q)))).pass).toBe(true);
    // A blocking error fails it even when everything was won.
    expect(openVerdict(s, report(story(s).map((q) => row(q)), [{ code: "ref.missing", severity: "error", path: "x", message: "" }])).pass).toBe(false);
  });
});

describe("open-world ladder steps", () => {
  it("escalates per mission: a chase made fair, soften the stage, simplify its objective, then cut it from the chain and reconnect", () => {
    let s = city();
    const tried = new Map<string, number>();
    const rep = () => report([], [stuck(s, "m3_runner", 0)]);
    // A chase is first played as written with a ride that can keep up: the courier's own is slower than the runner.
    const f = openStep(s, rep(), tried);
    expect(f.kind).toBe("soften");
    expect(f.changes.join(" ")).toMatch(/chase made fair: the stage gives street_racer at rooks_garage/);
    s = f.spec;
    const st0 = s.quests.find((q) => q.id === "m3_runner")!.stages[0]!;
    expect(st0.objective.type).toBe("chase");
    expect(st0.fail!.map((x) => x.kind)).toEqual(["target_escapes"]);
    expect(st0.begin).toContainEqual(expect.objectContaining({ do: "give_vehicle", ref: "street_racer", at: "rooks_garage" }));
    const a = openStep(s, rep(), tried);
    expect(a.kind).toBe("soften");
    s = a.spec;
    expect(s.quests.find((q) => q.id === "m3_runner")!.stages[0]!.fail).toEqual([]);
    const b = openStep(s, rep(), tried);
    expect(b.kind).toBe("simplify");
    s = b.spec;
    expect(s.quests.find((q) => q.id === "m3_runner")!.stages[0]!.objective).toMatchObject({ type: "drive", to: "lighthouse_point" });
    // Still failing after two more tries: the mission is cut and the one after it requires what it required.
    const reqs = (sp: GameSpec, id: string) => sp.quests.find((q) => q.id === id)!.mission!.requires.map((r) => r.ref);
    const before = reqs(s, "m3_runner");
    const next = s.quests.find((q) => q.mission?.kind === "story" && reqs(s, q.id).includes("m3_runner"))!.id;
    expect([before, next]).toEqual([["m2b_loft"], "m3b_bagman"]);
    tried.set("m3_runner", 3);
    const c = openStep(s, rep(), tried);
    expect(c.kind).toBe("cut_story");
    s = c.spec;
    expect(s.quests.some((q) => q.id === "m3_runner")).toBe(false);
    expect(reqs(s, next)).toEqual(before);
    // Districts are never cut.
    expect(s.regions.length).toBe(city().regions.length);
  });

  it("a stage that passed in the moment it began is dropped; what it did moves to the stage it passed with", () => {
    const s = city();
    const q0 = s.quests.find((q) => q.id === "m2_hot_cargo")!;
    const qi = s.quests.indexOf(q0);
    const n = q0.stages.length;
    q0.stages[1]!.then = [{ do: "set_flag", ref: "marker_one", n: 0, at: "", text: "" }];
    q0.stages[1]!.begin = [{ do: "call", ref: "rook_tamsin", n: 0, at: "", text: "Go." }];
    const unplayed = (k: number): Issue => ({ code: "playtest.open_stage_unplayed", severity: "error", path: `quests[${qi}].stages[${k}]`, message: "passed in the moment it began" });
    // A second issue for another mission's stage in the same step; a fault in the same mission waits for the next run.
    const a = openStep(s, report([], [unplayed(1), unplayed(1), stuck(s, "m2_hot_cargo", 2)]), new Map());
    expect(a.kind).toBe("simplify");
    const q = a.spec.quests.find((x) => x.id === "m2_hot_cargo")!;
    expect(q.stages).toHaveLength(n - 1);
    // Its completion actions run when the stage before it is done; its begin actions (here a call) begin with the
    // stage after it, which is when they ran before (code review 5, e10).
    expect(q.stages[0]!.then.map((x) => x.do)).toEqual([...q0.stages[0]!.then.map((x) => x.do), "set_flag"]);
    expect(q.stages[1]!.begin?.some((x) => x.do === "call" && x.ref === "rook_tamsin")).toBe(true);
    expect(a.changes).toHaveLength(1);
    expect(a.changes[0]).toMatch(/mission m2_hot_cargo stage 2: .* passed in the moment it began; dropped/);
    // A first stage: its actions go to the new first stage.
    const b = openStep(s, report([], [unplayed(0)]), new Map());
    const qb = b.spec.quests.find((x) => x.id === "m2_hot_cargo")!;
    expect(qb.stages[0]!.objective).toEqual(q0.stages[1]!.objective);
    expect(qb.stages[0]!.begin?.map((x) => x.do)).toEqual([...(q0.stages[0]!.begin ?? []).map((x) => x.do), "call"]);
  });

  it("a chase whose target starts where the mission is taken, or beside its finish, starts a district away first", () => {
    const s0 = city();
    const q0 = s0.quests.find((q) => q.id === "m3_runner")!;
    const sp = q0.stages[0]!.begin!.find((a) => a.do === "spawn_vehicle")!;
    // Beside the finish line: Lighthouse Point's own district.
    const finish = s0.regions.find((r) => r.landmarks.some((l) => l.id === "lighthouse_point"))!;
    sp.at = finish.landmarks.find((l) => l.id !== "lighthouse_point")!.id;
    const s = parseSpec(s0);
    const a = openStep(s, report([], [stuck(s, "m3_runner", 0)]), new Map());
    const st = a.spec.quests.find((q) => q.id === "m3_runner")!.stages[0]!;
    const at = st.begin!.find((x) => x.do === "spawn_vehicle")!.at;
    const district = (id: string) => a.spec.regions.find((r) => r.landmarks.some((l) => l.id === id))!.id;
    const giverAt = a.spec.npcs.find((n) => n.id === "rook_tamsin")!.at;
    expect(district(at)).not.toBe(finish.id);
    expect(district(at)).not.toBe(district(giverAt));
    expect(at).not.toBe(a.spec.open!.home);
    expect(a.changes.join(" ")).toMatch(new RegExp(`the target starts at ${at}`));
  });

  it("a hand-over the bot cannot make becomes a talk with the person it was for", () => {
    let s = city();
    const q0 = s.quests.find((q) => q.id === "m2_hot_cargo")!;
    const k = q0.stages.findIndex((st) => st.objective.type === "deliver");
    const tried = new Map<string, number>([["m2_hot_cargo", 1]]);
    const a = openStep(s, report([], [stuck(s, "m2_hot_cargo", k)]), tried);
    expect(a.kind).toBe("simplify");
    s = a.spec;
    expect(s.quests.find((q) => q.id === "m2_hot_cargo")!.stages[k]!.objective).toMatchObject({ type: "talk", ref: "rook_tamsin" });
    expect(a.changes.join(" ")).toMatch(/deliver became a talk with rook_tamsin/);
  });

  it("cuts a failing side activity, never the finale or the first mission", () => {
    const s = city();
    const tried = new Map<string, number>([["a_courier_rounds", 9], ["m6_finale", 9], ["m1_wheels", 9]]);
    const qi = (id: string) => s.quests.findIndex((q) => q.id === id);
    const issues: Issue[] = [
      { code: "playtest.open_mission_timeout", severity: "warn", path: `quests[${qi("a_courier_rounds")}].stages[0]`, message: "(a_courier_rounds, activity, seed 1)" },
      { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi("m6_finale")}].stages[0]`, message: "(m6_finale, finale, seed 1)" },
      { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi("m1_wheels")}].stages[0]`, message: "(m1_wheels, story, seed 1)" },
    ];
    expect(missionFaults(s, report([], issues)).map((f) => f.quest).sort()).toEqual(["a_courier_rounds", "m1_wheels", "m6_finale"]);
    const r = openStep(s, report([], issues), tried);
    expect(r.spec.quests.some((q) => q.id === "a_courier_rounds")).toBe(false);
    expect(r.spec.quests.some((q) => q.id === "m6_finale")).toBe(true);
    expect(r.spec.quests.some((q) => q.id === "m1_wheels")).toBe(true);
  });

  it("a mission stuck on the way somewhere is not cut, and its boss is not softened", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m6_finale");
    const route: Issue = { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi}].stages[1]`, message: `Mission "x" (m6_finale, finale, seed 1) is stuck at the tower on m6_finale stage 2: no progress for 60s; last route problem: exit toward open: no headway for 20s` };
    const r = openStep(s, report([], [route]), new Map([["m6_finale", 1]]));
    expect(r.spec.bosses).toEqual(s.bosses);
    const q4 = s.quests.findIndex((q) => q.id === "m4_witness");
    const r4 = openStep(s, report([], [{ ...route, path: `quests[${q4}].stages[1]`, message: route.message.replace(/m6_finale, finale/, "m4_witness, story") }]), new Map([["m4_witness", 3]]));
    expect(r4.spec.quests.some((q) => q.id === "m4_witness")).toBe(true);
  });

  it("a mission stuck on the way to its giver keeps its stages (nothing in them is at fault)", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m5_relays");
    const i: Issue = { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi}]`, message: `Mission "Cut the Wires" (m5_relays, story, seed 1) is stuck at Harbor Row (open at x 1, y 2) on m5_relays (Cut the Wires): take the mission: guide: Talk to Captain Marrow: no progress for 60s.` };
    const r = openStep(s, report([], [i]), new Map([["m5_relays", 0]]));
    expect(r.kind).toBe("none");
    expect(r.spec.quests.find((q) => q.id === "m5_relays")).toEqual(s.quests.find((q) => q.id === "m5_relays"));
  });

  it("a mission stuck on the way to a gated district gets the gates on that way opened, nothing cut", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m6_finale");
    const i: Issue = { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi}].stages[0]`, message: `Mission "x" (m6_finale, finale, seed 1) is stuck at Old Quarter on m6_finale stage 1: no progress for 60s; last route problem: no headway for 20s` };
    const r = openWayStep(s, report([], [i]));
    expect(r.kind).toBe("open");
    // The Glass Mile's crossing into the tower had the tower_open flag gate. The flag gate goes; the tower keeps the
    // finale's seal in its plain form, open once the mission the finale requires is done (code review 4, finding 1).
    expect(r.spec.regions.find((x) => x.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate).toEqual({ kind: "quest", ref: "m5b_ledger", n: 1 });
    expect(r.spec.quests.map((q) => q.id)).toEqual(s.quests.map((q) => q.id));
    expect(r.spec.regions.length).toBe(s.regions.length);
  });

  it("the sure path keeps the first mission and the finale, opens the way, cuts the unproven missions between", () => {
    const s = city();
    const r = surePath(s, report([row("m1_wheels"), row("m2_hot_cargo")]));
    expect(r.kind).toBe("sure");
    const story = r.spec.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").map((q) => q.id);
    expect(story).toEqual(["m1_wheels", "m2_hot_cargo", "m6_finale"]);
    expect(r.spec.regions.find((x) => x.id === "glass_mile")!.connections.find((c) => c.to === "nightjar_tower")!.gate).toEqual({ kind: "quest", ref: "m2_hot_cargo", n: 1 });
    expect(r.spec.regions.length).toBe(s.regions.length);
  });

  it("the sure path strips what blocking static errors point at before it cuts: a fail condition, a stage", () => {
    const s = city();
    const m3 = s.quests.findIndex((q) => q.id === "m3_runner");
    const m4 = s.quests.findIndex((q) => q.id === "m4_witness");
    const failN = s.quests[m3]!.stages[0]!.fail!.length;
    const stagesN = s.quests[m4]!.stages.length;
    const errs: Issue[] = [
      { code: "open.fail_invalid", severity: "error", path: `quests[${m3}].stages[0].fail[0].ref`, message: "" },
      { code: "quest.choice_flag_unset", severity: "error", path: `quests[${m4}].stages[0].objective.ref`, message: "" },
    ];
    // Every story mission won: nothing is cut, the lines that cannot happen go.
    const r = surePath(s, report(story(s).map((q) => row(q)), errs));
    expect(r.spec.quests.find((q) => q.id === "m3_runner")!.stages[0]!.fail?.length ?? 0).toBe(failN - 1);
    expect(r.spec.quests.find((q) => q.id === "m4_witness")!.stages.length).toBe(stagesN - 1);
    expect(story(r.spec)).toEqual(story(s));
  });

  it("the finale comes home: offered by the first giver, its fight entered from the start district", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m6_finale");
    const stuckFin: Issue = { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi}]`, message: `Mission "x" (m6_finale, finale, seed 1) is stuck at Old Quarter on m6_finale stage 2: no headway for 20s at 131.7,186.6` };
    const rep = report(story(s).slice(0, -1).map((q) => row(q)), [stuckFin]);
    expect(finaleStuckOnWay(s, rep)).toBe(true);
    const r = finaleHome(s, rep);
    expect(r.kind).toBe("home");
    const fin = r.spec.quests.find((q) => q.id === "m6_finale")!;
    const first = r.spec.quests.find((q) => q.mission?.kind === "story")!;
    expect(fin.mission!.giver).toBe(first.mission!.giver);
    const tower = r.spec.regions.find((x) => x.boss === "glass_queen")!;
    expect(tower.connections.map((c) => c.to)).toEqual([r.spec.start]);
    // The way in from home keeps the finale's seal in its plain form: it opens with the mission the finale requires.
    expect(r.spec.regions.find((x) => x.id === r.spec.start)!.connections.some((c) => c.to === tower.id && (!c.gate || c.gate.kind === "quest"))).toBe(true);
    expect(r.spec.regions.filter((x) => x.id !== r.spec.start && x.id !== tower.id).some((x) => x.connections.some((c) => c.to === tower.id))).toBe(false);
    // Nothing is cut: every district and mission stays.
    expect(r.spec.regions.length).toBe(s.regions.length);
    expect(story(r.spec)).toEqual(story(s));
    expect(r.changes.some((c) => /final fight's entrance is now in/.test(c))).toBe(true);
    // The generator puts the tower's door in the start district, and the world still checks.
    const w = buildWorld(r.spec, 1);
    expect(checkOpenWorld(r.spec, w).issues).toEqual([]);
    expect(w.areas.open!.exits.some((e) => e.toArea === tower.id && districtAt(w.areas.open!, e.rect.x, e.rect.y) === r.spec.start)).toBe(true);
    // A finale that was won, or lost in the fight, is not moved.
    expect(finaleStuckOnWay(s, report(story(s).map((q) => row(q))))).toBe(false);
  });

  it("the finale coming home never leaves a race from a place to itself (#269)", () => {
    const s = city();
    const fin = s.quests.find((q) => q.id === "m6_finale")!;
    // Two races in far districts before the fight, copied from the city's harbor sprint (as in lagoon-cup's finale).
    const sprint = s.quests.find((q) => q.id === "a_harbor_sprint")!.stages[0]!;
    fin.desc = `Race from the Harbor Sprint Start to Lighthouse Point and back. ${fin.desc}`;
    fin.stages.splice(1, 0, JSON.parse(JSON.stringify(sprint)), { ...JSON.parse(JSON.stringify(sprint)), objective: { type: "race", ref: "lighthouse_point", to: "race_line", n: 6 } });
    const before = parseSpec(s);
    expect(staticCheck(before).issues.filter((i) => i.code === "open.stage_invalid")).toEqual([]);
    const qi = before.quests.findIndex((q) => q.id === "m6_finale");
    const stuckFin: Issue = { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${qi}]`, message: `Mission "x" (m6_finale, finale, seed 1) is stuck at Harbor Row on m6_finale stage 2: no headway for 20s at 131.7,186.6` };
    const r = finaleHome(before, report(story(before).slice(0, -1).map((q) => row(q)), [stuckFin]));
    expect(r.kind).toBe("home");
    const after = r.spec.quests.find((q) => q.id === "m6_finale")!;
    // No stage starts and ends at one place; the first race is a drive home, the second (already there) is gone.
    expect(after.stages.some((st) => st.objective.type === "race" && st.objective.ref === st.objective.to)).toBe(false);
    expect(staticCheck(r.spec).issues.filter((i) => i.code === "open.stage_invalid")).toEqual([]);
    expect(after.stages.map((st) => st.objective.type)).toEqual(["reach", "drive", "defeat"]);
    expect(after.stages[1]!.timer).toBeUndefined();
    expect(r.changes.some((c) => /race started and ended at .*; it is a drive/.test(c))).toBe(true);
    expect(r.changes.some((c) => /where the player already is; dropped/.test(c))).toBe(true);
    // The finale no longer says "race" anywhere: the rung may be the ladder's last.
    expect(staticCheck(r.spec).issues.filter((i) => i.code === "open.race_not_raced")).toEqual([]);
    // The guard leaves a game with no such stage untouched.
    const plain = city();
    expect(settleSamePlace(plain)).toEqual([]);
    expect(plain).toEqual(city());
  });

  it("the sure path softens a boss the bot lost to", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m6_finale");
    const i: Issue = { code: "playtest.open_mission_lost", severity: "error", path: `quests[${qi}].stages[1]`, message: `Mission "x" (m6_finale, finale, seed 1): the game was lost: gave up on boss glass_queen` };
    const r = surePath(s, report(story(s).slice(0, -1).map((q) => row(q)), [i]));
    expect(r.kind).toBe("sure");
    expect(r.spec.bosses[0]!.toughness).toBe(s.bosses[0]!.toughness - 1);
  });

  it("never loses what opens a district: a cut mission's flag moves to the one before it", () => {
    let s = city();
    // m5 sets tower_open, which the Glass Mile's crossing into the tower needs.
    const tried = new Map<string, number>([["m5_relays", 3]]);
    const qi = s.quests.findIndex((q) => q.id === "m5_relays");
    const i: Issue = { code: "playtest.open_mission_timeout", severity: "error", path: `quests[${qi}].stages[0]`, message: "(m5_relays, story, seed 1)" };
    const r = openStep(s, report([], [i]), tried);
    expect(r.kind).toBe("cut_story");
    s = r.spec;
    expect(s.quests.some((q) => q.id === "m5_relays")).toBe(false);
    expect(s.quests.find((q) => q.id === "m4_witness")!.rewards.some((a) => a.do === "set_flag" && a.ref === "tower_open")).toBe(true);
  });

  it("a lost boss fight softens the boss of the mission", () => {
    const s = city();
    const bi = s.bosses.findIndex((b) => b.id === "glass_queen");
    const issue: Issue = { code: "playtest.open_mission_lost", severity: "error", path: `bosses[${bi}]`, message: `Mission "The Glass Queen" (m6_finale, finale, seed 1): the mid-skill bot lost the fight` };
    const r = openStep(s, report([], [issue]), new Map([["m6_finale", 1]]));
    expect(r.kind).toBe("boss");
    expect(r.spec.bosses[bi]!.toughness).toBe(s.bosses[bi]!.toughness - 1);
  });

  it("a boss the difficulty's human profile could not beat is softened like a lost fight; one the clock cut is not; a tight timer does not block", () => {
    const s = city();
    const bi = s.bosses.findIndex((b) => b.id === "glass_queen");
    const won = story(s).map((q) => row(q));
    for (const code of ["human.boss_hard"]) {
      const issue: Issue = { code, severity: "error", path: `bosses[${bi}]`, message: "The Glass Queen is too hard for a standard game." };
      expect(openVerdict(s, report(won, [issue])).pass).toBe(false);
      expect(missionFaults(s, report(won, [issue]))).toEqual([{ quest: "m6_finale", stage: s.quests.find((q) => q.id === "m6_finale")!.stages.findIndex((x) => x.objective.type === "defeat"), boss: "glass_queen", code, route: false }]);
      const r = openStep(s, report(won, [issue]), new Map([["m6_finale", 1]]));
      expect(r.kind).toBe("boss");
      expect(r.spec.bosses[bi]!.toughness).toBe(s.bosses[bi]!.toughness - 1);
      expect(surePath(s, report(won, [issue])).spec.bosses[bi]!.toughness).toBe(s.bosses[bi]!.toughness - 1);
    }
    // A boss the wall clock cut is a warning: the game is unproven for its difficulty, and nothing is repaired for it.
    const cut: Issue = { code: "human.boss_unmeasured", severity: "warn", path: `bosses[${bi}]`, message: "The clock ran out before The Glass Queen could be fought." };
    expect(openVerdict(s, report(won, [cut])).pass).toBe(true);
    expect(missionFaults(s, report(won, [cut]))).toEqual([]);
    const tight: Issue = { code: "human.timer_tight", severity: "warn", path: "quests[7].stages[0]", message: "The clock gives 38 s; our average player would need about 40 s." };
    expect(openVerdict(s, report(won, [tight])).pass).toBe(true);
    expect(missionFaults(s, report(won, [tight]))).toEqual([]);
  });
});

describe("item counts an open world cannot meet", () => {
  const issue = (code: string, path: string, message: string) => ({ code, path, message, severity: "error" as const, stage: "static" as const });
  const report = (issues: ReturnType<typeof issue>[]) => ({ ok: false, issues, playtests: [], balance: {}, checklist: [], ms: 0 }) as unknown as VerifyReport;

  it("lowers a collect to what the game guarantees and opens a way that asks for items handed out later", () => {
    const base = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
    const qi = base.quests.findIndex((q) => q.stages.some((st) => st.objective.type === "collect" || st.objective.type === "deliver"));
    const si = base.quests[qi]!.stages.findIndex((st) => st.objective.type === "collect" || st.objective.type === "deliver");
    const item = base.quests[qi]!.stages[si]!.objective.ref;
    base.quests[qi]!.stages[si]!.objective.n = 3;
    const ri = base.regions.findIndex((r) => r.connections.some((c) => c.gate));
    const conn = base.regions[ri]!.connections.find((c) => c.gate)!;
    conn.gate = { kind: "items", ref: item, n: 4 } as typeof conn.gate;
    const out = settleCounts(base, report([
      issue("quest.item_unobtainable", `quests[${qi}].stages[${si}].objective.n`, `Quest x needs 3 × ${item}, but the spec guarantees only 2.`),
      issue("world.count_short", `regions[${ri}]`, `The exit of a to b in a needs 4 × ${item}; the built world places 0 and the spec gives 7 more in play, but none can be held when the player gets there.`),
    ]));
    expect(out.spec.quests[qi]!.stages[si]!.objective.n).toBe(2);
    expect(out.spec.regions[ri]!.connections.find((c) => c.to === conn.to)!.gate).toBeUndefined();
    expect(out.changes).toHaveLength(2);
  });

  it("changes nothing without such errors", () => {
    const spec = OPEN_FIXTURES.open_saltmarrow!;
    expect(settleCounts(spec, report([])).spec).toBe(spec);
  });
});

describe("static code fixes", () => {
  it("a choice stage nothing offers becomes a talk with the mission's giver", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m4_witness");
    s.quests[qi]!.stages.push({ text: "Choose", objective: { type: "choice", ref: "nobody_sets_this", to: "", n: 1 }, then: [] } as never);
    const k = s.quests[qi]!.stages.length - 1;
    const r = choiceFix([`quests[${qi}].stages[${k}].objective.ref`]).apply(s);
    expect(r.spec.quests[qi]!.stages[k]!.objective).toMatchObject({ type: "talk", ref: "rook_tamsin" });
    expect(r.changes).toHaveLength(1);
  });
});

describe("the win follows the finale", () => {
  it("a boss or flag win of an open world becomes finishing the finale; a sound game is left alone", () => {
    const s = city();
    s.win = { ...s.win, kind: "flag", ref: "some_lever_on" };
    const r = winFix.apply(s);
    expect(r.spec.win).toMatchObject({ kind: "quest", ref: "m6_finale" });
    expect(r.changes).toHaveLength(1);
    expect(staticCheck(r.spec).issues.some((i) => i.code === "open.win_not_finale")).toBe(false);
    const sound = city();
    expect(winFix.apply(sound).spec).toBe(sound);
  });
});

describe("gates that gate", () => {
  // Study round A, ringside-couriers-03: the Spire open from the first minute, its keycard opening nothing.
  const ungated = () => {
    const s = city();
    for (const r of s.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate;
    return s;
  };
  const wayIn = (s: GameSpec) => s.regions.flatMap((r) => r.connections.filter((c) => c.to === "nightjar_tower" && r.id !== "nightjar_tower"));

  it("the finale's region, open from the start, is shut behind the flag the story sets for it", () => {
    const s = ungated();
    expect(staticCheck(s).issues.some((i) => i.code === "open.finale_open" && i.severity === "error")).toBe(true);
    const r = gateFix.apply(s);
    expect(wayIn(r.spec).map((c) => c.gate)).toEqual([{ kind: "flag", ref: "tower_open", n: 1 }]);
    expect(staticCheck(r.spec).issues.filter((i) => i.code === "open.finale_open")).toEqual([]);
  });

  it("an idle key the story hands out becomes the gate; one nothing hands out becomes a plain item", () => {
    const s = ungated();
    s.items.push({ ...s.items[0]!, id: "tower_keycard", name: "Tower Keycard", kind: "key" }, { ...s.items[0]!, id: "odd_key", name: "Odd Key", kind: "key" });
    s.quests.find((q) => q.id === "m5_relays")!.rewards.push({ do: "give_item", ref: "tower_keycard", n: 1, at: "", text: "" });
    const r = gateFix.apply(parseSpec(s));
    expect(wayIn(r.spec).map((c) => c.gate)).toEqual([{ kind: "key", ref: "tower_keycard", n: 1 }]);
    expect(r.spec.items.find((i) => i.id === "odd_key")!.kind).toBe("quest");
    expect(r.spec.items.find((i) => i.id === "tower_keycard")!.kind).toBe("key");
    expect(staticCheck(r.spec).issues.filter((i) => i.code === "open.finale_open" || i.code === "open.key_opens_nothing")).toEqual([]);
  });

  it("with no key and no flag, the way in opens when the mission before the finale is done; a sound game is left alone", () => {
    const s = ungated();
    for (const q of s.quests) {
      q.rewards = q.rewards.filter((a) => !(a.do === "set_flag" && a.ref === "tower_open"));
      for (const st of q.stages) st.then = st.then.filter((a) => !(a.do === "set_flag" && a.ref === "tower_open"));
    }
    const fin = s.quests.find((q) => q.mission?.kind === "finale")!;
    const pre = fin.mission!.requires.filter((g) => g.kind === "quest").map((g) => g.ref).pop()!;
    expect(wayIn(gateFix.apply(s).spec).map((c) => c.gate)).toEqual([{ kind: "quest", ref: pre, n: 1 }]);
    const sound = city();
    expect(gateFix.apply(sound).spec).toBe(sound);
  });
});

describe("what any rung leaves has the finale rules settled (code review 5, e3)", () => {
  // The plain finale, a cut of optional content and the static clean-ups do not go through open-ladder's finish;
  // repair.ts settles the finale rules on every spec the open ladder verifies with this same function.
  it("settleFinale seals an ungated finale region, makes the win the finale, says what it did, and is idempotent", () => {
    const s = city();
    for (const r of s.regions) for (const c of r.connections) if (c.to === "nightjar_tower") delete c.gate;
    s.win = { ...s.win, kind: "flag", ref: "some_lever_on" };
    const changes = settleFinale(s);
    expect(changes.some((c) => /nightjar_tower, where the story ends, was open from the start/.test(c))).toBe(true);
    expect(changes.some((c) => /^win: /.test(c))).toBe(true);
    const errors = staticCheck(parseSpec(s)).issues.filter((i) => i.severity === "error" && /^open\.(finale_open|key_opens_nothing|win_not_finale)$/.test(i.code));
    expect(errors).toEqual([]);
    expect(settleFinale(s)).toEqual([]);
    // A game without an open world is not touched.
    expect(settleFinale(parseSpec(JSON.parse(JSON.stringify(REGIONAL)))) ).toEqual([]);
  });
});

describe("an unplayed stage, dropped by the ladder", () => {
  it("is dropped with its actions kept, the mission stays, and the change is one plain line", () => {
    const before = city();
    const qi = before.quests.findIndex((q) => q.id === "m4_witness");
    const k = 1;
    before.quests[qi]!.stages[k]!.then = [...before.quests[qi]!.stages[k]!.then, { do: "set_flag", ref: "witness_met", n: 0, at: "", text: "" }];
    const i: Issue = { code: "playtest.open_stage_unplayed", severity: "error", path: `quests[${qi}].stages[${k}]`, message: "passed in the moment it began" };
    const s = structuredClone(before);
    const changes = dropUnplayed(s, report([], [i]));
    // A first stage that passed as the mission was taken: its actions move to the new first stage's begin.
    // What is safe to run twice (a flag) goes to its begin, which runs again on every retry; what must happen once
    // (money) stays in its completion actions (code review 5, e1 and B2).
    const first = city();
    const fq = first.quests[qi]!;
    fq.stages[0]!.then = [...fq.stages[0]!.then, { do: "set_flag", ref: "witness_first", n: 0, at: "", text: "" }, { do: "give_money", ref: "", n: 2, at: "", text: "" }];
    dropUnplayed(first, report([], [{ ...i, path: `quests[${qi}].stages[0]` }]));
    expect((fq.stages[0]!.begin ?? []).some((a) => a.do === "set_flag" && a.ref === "witness_first")).toBe(true);
    expect((fq.stages[0]!.begin ?? []).some((a) => a.do === "give_money")).toBe(false);
    expect(fq.stages[0]!.then.filter((a) => a.do === "give_money")).toHaveLength(1);
    const after = s.quests[qi]!;
    expect(after.stages).toHaveLength(before.quests[qi]!.stages.length - 1);
    expect(after.stages[k - 1]!.then.some((a) => a.do === "set_flag" && a.ref === "witness_met")).toBe(true);
    expect(changes).toHaveLength(1);
    const lines = diffSpecs(before, parseSpec(s));
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.join(" ")).toContain(before.quests[qi]!.title);
    // Reported as a warning: nothing is dropped.
    const warned = city();
    expect(dropUnplayed(warned, report([], [{ ...i, severity: "warn" }]))).toEqual([]);
    expect(warned).toEqual(city());
  });
});

describe("the finale's last stage, met when it began (#39)", () => {
  it("is not dropped: it gets an object of its own where the stage before ends", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.mission?.kind === "finale");
    const q = s.quests[qi]!;
    const lm = s.regions[0]!.landmarks[0]!;
    const far = s.regions[1]!.landmarks[0]!;
    s.objects.push({ id: "old_lever", type: "switch", name: "Old Lever", region: s.regions[1]!.id, at: far.id, item: "", flag: "", text: "", hidden: false });
    q.stages.push({ text: "Reach it", objective: { type: "reach", ref: lm.id, to: "", n: 1 }, then: [] }, { text: "Use the Old Lever", objective: { type: "activate", ref: "old_lever", to: "", n: 1 }, then: [] });
    const n = q.stages.length;
    const i: Issue = { code: "playtest.open_stage_unplayed", severity: "error", path: `quests[${qi}].stages[${n - 1}]`, message: "passed in the moment it began" };
    const out = dropUnplayed(s, report([], [i]));
    expect(q.stages).toHaveLength(n);
    const own = s.objects.find((o) => o.id === q.stages.at(-1)!.objective.ref)!;
    expect(own).toMatchObject({ type: "switch", at: lm.id });
    expect(own.id).not.toBe("old_lever");
    expect(out.join(" ")).toMatch(/put there for it/);
    parseSpec(s);
  });
});

// Code review 5, e2, e9, e10: what dropping an unplayed stage must keep.
describe("dropUnplayed", () => {
  const unplayed = (qi: number, k: number): Issue => ({ code: "playtest.open_stage_unplayed", severity: "error", path: `quests[${qi}].stages[${k}]`, message: "passed in the moment it began" });

  it("a dropped stage's spawns begin with the stage after it, owned by a stage that is active when they appear (e10)", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m3c_file");
    const q = s.quests[qi]!;
    // The collect of the bribe file (stage 2) puts the file down and makes a call as it begins.
    const begin: string[] = q.stages[1]!.begin!.map((a) => a.do);
    dropUnplayed(s, report([], [unplayed(qi, 1)]));
    expect(q.stages.map((x) => x.objective.type)).toEqual(["reach", "deliver"]);
    expect(q.stages[1]!.begin!.map((a) => a.do)).toEqual([...begin.filter((d) => d === "call"), ...begin.filter((d) => d !== "call")]);
    expect(q.stages[0]!.then.some((a) => a.do === "spawn_item")).toBe(false);
  });

  it("a rule on a later stage of the mission follows the drop (e9)", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m3c_file");
    s.rules.push({ id: "file_home", on: "quest_stage", ref: "m3c_file", n: 3, if: [], do: [{ do: "toast", ref: "", n: 0, at: "", text: "Rook has the file." }], once: true });
    const out = dropUnplayed(s, report([], [unplayed(qi, 1)]));
    expect(s.rules.find((r) => r.id === "file_home")!.n).toBe(2);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(/rule file_home: now waits on stage 2/);
  });

  it("a mission whose only stage passed at once becomes a talk with its giver; one with no giver is left and named (e2)", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.id === "m1_wheels");
    const q = s.quests[qi]!;
    const out = dropUnplayed(s, report([], [unplayed(qi, 0)]));
    expect(q.stages).toHaveLength(1);
    expect(q.stages[0]!.objective).toMatchObject({ type: "talk", ref: q.mission!.giver });
    expect(q.stages[0]!.fail).toBeUndefined();
    expect(out[0]).toMatch(/its only stage, steal courier_van, passed in the moment it began; it is a talk with rook_tamsin/);
    const ai = s.quests.findIndex((x) => x.id === "a_harbor_sprint");
    const a = s.quests[ai]!;
    const was = JSON.stringify(a.stages);
    const left = dropUnplayed(s, report([], [unplayed(ai, 0)]));
    expect(JSON.stringify(a.stages)).toBe(was);
    expect(left[0]).toMatch(/left as it is/);
  });
});

describe("a stage that asks the player to use a pylon", () => {
  // A stored generated game ("light the four braziers" after the boss, the braziers written as pylons): a written
  // pylon cannot be hit or used, so the stage could never be done. It went unseen while the boss's death won the
  // game; once the finale has to be finished, the bot softlocked there and the ladder failed the game.
  it("is reported, and the pylon becomes a torch; a pylon a stage defends is left alone", () => {
    const s = city();
    const fin = s.quests.find((q) => q.mission?.kind === "finale")!;
    const at = s.regions.find((r) => r.id === "nightjar_tower")!.landmarks[0]?.id ?? "";
    // No flag on purpose: a torch with no flag starts lit and could never be used (code review 5, e6).
    const obj = (id: string) => ({ ...s.objects[0]!, id, type: "pylon" as const, name: id, region: "nightjar_tower", at, flag: "", item: "", gate: undefined });
    s.objects.push(obj("brazier_a"), obj("ward_stone"));
    fin.stages.push({ text: "Light the brazier", objective: { type: "activate", ref: "brazier_a", to: "", n: 1 }, then: [] } as never);
    const spec = parseSpec(s);
    expect(staticCheck(spec).issues.some((i) => i.code === "quest.activate_invalid" && i.severity === "error")).toBe(true);
    const r = pylonFix.apply(spec);
    expect(r.spec.objects.find((o) => o.id === "brazier_a")!.type).toBe("torch");
    // It starts unlit, so a press lights it and counts: the sim lights a torch with a flag on use (objects.test.ts,
    // "torch with a flag starts unlit and lights on interact or fire").
    expect(r.spec.objects.find((o) => o.id === "brazier_a")!.flag).toBe("brazier_a_lit");
    expect(r.spec.objects.find((o) => o.id === "ward_stone")!.type).toBe("pylon");
    expect(staticCheck(r.spec).issues.filter((i) => i.code === "quest.activate_invalid")).toEqual([]);
    expect(pylonFix.apply(r.spec).spec).toBe(r.spec);
  });
});

describe("the last resorts agree with the finale rules (code review 4, finding 1)", () => {
  // Opening the way and the sure path removed the finale's own gate; open.finale_open then blocked a game that
  // shipped by those steps before. Each step now leaves the finale sealed by the mission before it, which is done
  // by the time the finale is offered, so the fault that opened the way cannot come back with the seal.
  const stuckFinale = (s: GameSpec) => {
    const fin = s.quests.find((q) => q.mission?.kind === "finale")!;
    const i: Issue = { code: "playtest.open_mission_stuck", severity: "error", path: `quests[${s.quests.indexOf(fin)}].stages[0]`, message: `Mission "${fin.title}" (${fin.id}, finale, seed 1) is stuck at the gate on ${fin.id} stage 1: no walkable path to the way in` };
    return { fin, rep: report([], [i]) };
  };
  const FINALE_CODES = /^open\.(finale_open|key_opens_nothing|win_not_finale)$/;

  it.each(["open_saltmarrow", "open_sundered_vale"])("%s: opening the way and the sure path leave none of the three codes, and every static error they leave is listed", (name) => {
    for (const step of [openWayStep, surePath]) {
      const s = parseSpec(JSON.parse(JSON.stringify(OPEN_FIXTURES[name]!)));
      const { fin, rep } = stuckFinale(s);
      const r = step(s, rep);
      // Nothing to open on the way (the survival game's spire hangs off an open district): no step, nothing to check.
      if (!r.changes.length) continue;
      const errors = staticCheck(r.spec).issues.filter((i) => i.severity === "error");
      expect(errors.filter((i) => FINALE_CODES.test(i.code)).map((i) => `${i.code} ${i.path}`), step.name).toEqual([]);
      // The seal that is left opens with the mission the finale requires: nothing the bot can be stuck on.
      const region = r.spec.regions.find((x) => x.layout !== "top_open" && x.id !== r.spec.start && fin.stages.some((st) => st.objective.ref === x.id || x.boss === st.objective.ref || x.landmarks.some((l) => l.id === st.objective.ref)));
      const ways = r.spec.regions.flatMap((x) => x.connections.filter((c) => c.to === region?.id && x.id !== region?.id));
      for (const c of ways) expect(c.gate?.kind, `${step.name}: ${JSON.stringify(c)}`).toBe("quest");
      // Taken again on its own result, the step finds nothing to open: the plain seal bars nothing, so the ladder
      // moves on instead of opening the same way over and over (a stored game spent its whole budget that way).
      if (step === openWayStep) expect(step(r.spec, rep).kind, "second openWayStep").toBe("none");
      // And nothing else blocking is left: an act emptied by the cuts is gone, no companion waits for a cut mission
      // (a checklist miss is a design goal the ladder reports, never a blocker).
      expect(errors.filter((i) => i.code !== "checklist.fail").map((i) => `${i.code} ${i.path}`), `${step.name} leaves`).toEqual([]);
    }
  });
});

describe("static stage stripping", () => {
  const unreachable = (qi: number, si: number): Issue => ({ code: "quest.stage_unreachable", severity: "error", path: `quests[${qi}].stages[${si}].objective`, message: "can never be completed" });

  it("keeps the finale's last fight, but drops a last talk that cannot happen (a real run)", () => {
    const s = city();
    const qi = s.quests.findIndex((q) => q.mission?.kind === "finale");
    const fight = s.quests[qi]!.stages.length - 1;
    expect(stripStatic(s, report([], [unreachable(qi, fight)]))).toEqual([]);
    s.quests[qi]!.stages.push({ text: "Talk to Rook", objective: { type: "talk", ref: "rook_tamsin", to: "", n: 1 }, then: [] } as never);
    const talk = s.quests[qi]!.stages.length - 1;
    expect(stripStatic(s, report([], [unreachable(qi, talk)]))).toHaveLength(1);
    expect(s.quests[qi]!.stages.at(-1)!.objective.type).toBe("defeat");
  });
});

describe("static stripping keeps the tool ladder (issue #34)", () => {
  const unwinnable = (message: string): Issue => ({ code: "win.unreachable", severity: "error", path: "win", message });
  const rockTiers = (s: GameSpec) => Object.fromEntries((s.blocks ?? []).filter((b) => b.kind === "rock" || b.kind === "ore").map((b) => [b.id, b.tier]));

  it("an unreachable win the tool ladder does not cause leaves every tier alone (the ice-shelf case)", () => {
    // The ice-shelf finale carried a win action before its boss stage: unreachable, and nothing to do with tools.
    // The old rung hand-mined every natural block of the game (and the win stayed unreachable).
    const s = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    const before = rockTiers(s);
    const changes = stripStatic(s, report([], [unwinnable("stage 5 of q6_finale (defeat hollow_king) is never completed ← its target is reachable, but not while this stage is active")]));
    expect(changes).toEqual([]);
    expect(rockTiers(s)).toEqual(before);
  });

  it("a ladder that does not meet is mended one tier at a time before anything is mined by hand", () => {
    // The tier 2 pick made from iron, which grows only past the tier 2 seal and needs tier 2 to mine.
    const s = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    s.recipes!.find((r) => r.item === "stone_pick")!.inputs = [{ item: "iron_ingot", n: 2 }, { item: "plank", n: 2 }];
    const changes = stripStatic(s, report([], [unwinnable("stage 3 of q3_stone (craft stone_pick) is never completed")]));
    expect(changes).toEqual([
      "block iron_rock also grows in stonebarrow: the Stone Pick needs its iron_ore, which grew only past the seal it opens (win.unreachable)",
      "block iron_rock is mined one tier lower (tier 2 -> 1): win.unreachable",
    ]);
    // Every other tier stays: stone and coal at 1, sunstone at 3; the old rung set all four to 0.
    expect(rockTiers(s)).toEqual({ stone_rock: 1, coal_rock: 1, iron_rock: 1, sunstone_rock: 3 });
  });

  it("a block the message names goes down one tier, not to hand", () => {
    const s = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    const changes = stripStatic(s, report([], [unwinnable("recipe r_sunkey needs 3 × sunstone ← block sunstone_rock needs a pick of tier 3 (circular)")]));
    expect(changes).toEqual(["block sunstone_rock is mined one tier lower (tier 3 -> 2): win.unreachable"]);
    expect(rockTiers(s).sunstone_rock).toBe(2);
  });
});

describe("a changed mission's text follows its stages", () => {
  it("a stealth stage softened by the ladder no longer says to stay unseen, in its line or the description (#21)", () => {
    const s = city();
    const r = openStep(s, report([], [stuck(s, "m3c_file", 1)]), new Map());
    expect(r.kind).toBe("soften");
    const q = r.spec.quests.find((x) => x.id === "m3c_file")!;
    expect(q.stages[1]!.fail).toEqual([]);
    expect(q.stages[1]!.text).not.toMatch(/seen/i);
    expect(q.desc).not.toMatch(/seen/i);
  });

  it("a catch the bot could not fish is put down where the mission is given, and its line says find (#26)", () => {
    const s = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    const q = s.quests.find((x) => x.id === "q2b_hearth")!;
    q.stages.unshift({ text: "Catch 2 Raw Trout at the river", objective: { type: "collect", ref: "raw_trout", to: "", n: 2 }, then: [] });
    const r = openStep(s, report([], [stuck(s, "q2b_hearth", 0)]), new Map([["q2b_hearth", 1]]));
    expect(r.kind).toBe("simplify");
    expect(r.changes.join(" ")).toMatch(/raw_trout is only caught or grown; the stage puts 2 down at/);
    const st = r.spec.quests.find((x) => x.id === "q2b_hearth")!.stages[0]!;
    expect(st.objective).toMatchObject({ type: "collect", ref: "raw_trout", n: 2 });
    expect(st.begin).toContainEqual(expect.objectContaining({ do: "spawn_item", ref: "raw_trout", n: 2 }));
    expect(st.text).toMatch(/^Find 2 Raw Trout/);
  });
});
