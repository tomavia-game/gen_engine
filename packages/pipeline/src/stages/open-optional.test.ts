import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Issue, type PlaytestResult, type VerifyReport } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { CUTS, finaleBlocked, openStep, PLAIN, QUIET, stripStep } from "./open-ladder";
import { carryPlaytestIssues, cutFailedSide, cutOptional, plainFinale, quietWorld } from "./open-optional";
import { degrade } from "./repair";

const row = (quest: string): PlaytestResult => ({ seed: 1, skill: "mid", outcome: "won", seconds: 10, deaths: 0, kills: 0, damageTaken: 0, questsDone: [quest], regionsVisited: [], bossFights: {} });
const report = (issues: Issue[], playtests: PlaytestResult[] = []): VerifyReport => ({ ok: false, issues, playtests, checklist: [], balance: {} }) as unknown as VerifyReport;
const err = (code: string, path: string, message = ""): Issue => ({ code, severity: "error", path, message });
const qi = (s: GameSpec, id: string) => s.quests.findIndex((q) => q.id === id);
const story = (s: GameSpec) => s.quests.filter((q) => q.mission?.kind === "story" || q.mission?.kind === "finale").map((q) => q.id);

/** The city reference game with a side job, a property, a companion, street events and acts, each used by a mission. */
function busyCity(): GameSpec {
  const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
  const landmark = s.regions.find((r) => r.layout === "top_open")!.landmarks[0]!.id;
  Object.assign(s, {
    jobs: [{ id: "night_cabs", name: "Night Cabs", kind: "taxi" }],
    properties: [{ id: "pier_loft", name: "Pier Loft", at: landmark }],
  });
  s.open!.life = { talk: true, rob: false, events: 2, eventKinds: ["mugging"], companions: [{ npc: "rook_tamsin", role: "fighter", weapon: "", after: "" }] };
  s.open!.needs = { hunger: 2, warmth: 0 };
  s.open!.story = { acts: [{ title: "Act 1", intro: "" }], endings: [{ id: "free", title: "The End", text: "You did it.", if: [] }], rival: "" };
  for (const q of s.quests) if (q.mission && (q.mission.kind === "story" || q.mission.kind === "finale")) q.mission.act = 1;
  // A side activity is the job; a story mission also asks for it in one of its stages, and recruits the companion.
  s.quests[qi(s, "a_turf")]!.stages = [{ text: "Drive two fares", objective: { type: "job", ref: "night_cabs", to: "", n: 2 }, then: [] } as never];
  const m4 = s.quests[qi(s, "m4_witness")]!;
  m4.stages.push({ text: "Buy the Pier Loft", objective: { type: "buy", ref: "pier_loft", to: "", n: 1 }, then: [{ do: "recruit", ref: "rook_tamsin" }, { do: "set_ending", ref: "free" }] } as never);
  return parseSpec(s);
}

describe("optional content is cut, never the story", () => {
  it("a failed check on a side job cuts the job and the activity built on it", () => {
    const s = busyCity();
    const r = cutOptional(s, report([err("city.job_invalid", "jobs[0].vehicle")]));
    expect(r.kind).toBe("optional");
    expect(r.spec.jobs ?? []).toEqual([]);
    expect(r.spec.quests.some((q) => q.id === "a_turf")).toBe(false);
    expect(story(r.spec)).toEqual(story(s));
  });

  it("a failed check on a property drops the story stage that buys it, keeping the mission", () => {
    const s = busyCity();
    const n = s.quests[qi(s, "m4_witness")]!.stages.length;
    const r = cutOptional(s, report([err("city.property_invalid", "properties[0].at")]));
    expect(r.spec.properties ?? []).toEqual([]);
    expect(r.spec.quests.find((q) => q.id === "m4_witness")!.stages.length).toBe(n - 1);
    expect(story(r.spec)).toEqual(story(s));
  });

  it("a companion, street events, a need and the acts go when their checks fail, with what names them", () => {
    const s = busyCity();
    const r = cutOptional(s, report([
      err("life.ref", "open.life.companions[0].weapon"),
      err("life.event_unfit", "open.life.eventKinds[0]"),
      err("wild.food", "open.needs.hunger"),
      err("open.story_act", `quests[${qi(s, "m2_hot_cargo")}].mission.act`),
    ]));
    expect(r.spec.open!.life!.companions).toEqual([]);
    expect(r.spec.open!.life!.events).toBe(0);
    expect(r.spec.open!.needs!.hunger).toBe(0);
    expect(r.spec.open!.story).toBeUndefined();
    expect(r.spec.quests.every((q) => q.mission?.act === undefined)).toBe(true);
    const then = r.spec.quests.find((q) => q.id === "m4_witness")!.stages.flatMap((x) => x.then ?? []);
    expect(then.some((a) => a.do === "recruit" || a.do === "set_ending")).toBe(false);
    expect(story(r.spec)).toEqual(story(s));
  });

  it("an action that names something that is not there is removed by its path", () => {
    const s = busyCity();
    const m4 = qi(s, "m4_witness");
    const k = s.quests[m4]!.stages.length - 1;
    const r = cutOptional(s, report([err("open.story_ending", `quests[${m4}].stages[${k}].then[1].ref`)]));
    const then = r.spec.quests[m4]!.stages[k]!.then;
    expect(then.map((a) => a.do)).toEqual(["recruit"]);
  });

  it("degrade cuts optional content in the static phase too, and touches nothing in a game without it", () => {
    const s = busyCity();
    const d = degrade(s, report([err("city.job_invalid", "jobs[0].kind")]));
    expect(d.removed.some((x) => /side jobs cut/.test(x))).toBe(true);
    expect(d.spec.quests.some((q) => q.id === "a_turf")).toBe(false);
    expect(cutOptional(parseSpec(OPEN_FIXTURES.open_saltmarrow!), report([])).kind).toBe("none");
  });
});

describe("quiet world and plain finale", () => {
  it("quiet switches off street events, companions and needs, and their actions", () => {
    const r = quietWorld(busyCity());
    expect(r.changes.length).toBeGreaterThanOrEqual(3);
    expect(r.spec.open!.life!.events).toBe(0);
    expect(r.spec.open!.life!.companions).toEqual([]);
    expect(r.spec.open!.needs!.hunger).toBe(0);
    expect(r.spec.quests.flatMap((q) => q.stages.flatMap((x) => x.then ?? [])).some((a) => a.do === "recruit")).toBe(false);
    // The reference city has street events and two companions of its own: both go, and nothing names them after.
    const ref = quietWorld(parseSpec(OPEN_FIXTURES.open_saltmarrow!));
    expect(ref.changes).toEqual(["street events switched off", "companions switched off (benny_quill, ines_larkspur)"]);
    expect([ref.spec.open!.life!.events, ref.spec.open!.life!.eventKinds, ref.spec.open!.life!.companions]).toEqual([0, [], []]);
    const acts = (sp: GameSpec) => [
      ...sp.quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((x) => [...(x.then ?? []), ...(x.begin ?? [])])]),
      ...sp.dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)])),
      ...sp.rules.flatMap((x) => x.do),
    ];
    expect(acts(ref.spec).filter((a) => ["recruit", "dismiss", "world_event"].includes(a.do))).toEqual([]);
    // A game without street events, companions or needs is left as it is.
    const calm = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
    Object.assign(calm.open!.life!, { events: 0, eventKinds: [], companions: [] });
    delete calm.open!.needs;
    expect(quietWorld(parseSpec(calm)).changes).toEqual([]);
  });

  it("the plain finale is go to the boss's place and defeat the boss, untimed, keeping what it handed out", () => {
    const s = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
    const fin = s.quests[qi(s, "m6_finale")]!;
    fin.stages = [
      { text: "Chase the driver", objective: { type: "chase", ref: "syndicate_driver", to: "", n: 1 }, timer: 3, fail: [{ kind: "time_out" }], then: [{ do: "set_flag", ref: "driver_caught" }] },
      ...fin.stages,
    ] as never;
    const sp = parseSpec(s);
    expect(plainFinale(parseSpec(OPEN_FIXTURES.open_saltmarrow!)).changes).toEqual([]);
    const r = plainFinale(sp);
    const out = r.spec.quests.find((q) => q.id === "m6_finale")!;
    const lair = r.spec.regions.find((x) => x.boss === "glass_queen")!;
    expect(out.stages.map((x) => [x.objective.type, x.objective.ref])).toEqual([["reach", lair.id], ["defeat", "glass_queen"]]);
    expect(out.stages.every((x) => !x.timer && !(x.fail ?? []).length)).toBe(true);
    expect(out.stages[1]!.then.some((a) => a.do === "set_flag" && a.ref === "driver_caught")).toBe(true);
    expect(story(r.spec)).toEqual(story(sp));
  });

  it("openStep cuts one failing story mission on its own, quiets the world before a second cut, and makes a failing finale plain instead of giving up", () => {
    const s = busyCity();
    const stuckAt = (sp: GameSpec, id: string): Issue => err("playtest.open_mission_timeout", `quests[${qi(sp, id)}].stages[0]`, `(${id}, story, seed 1)`);
    // Past every rung of its own (a chase has one more: made fair first, open-ladder.ts fairChase).
    const tried = new Map<string, number>([["m3_runner", 4], ["m4_witness", 3]]);
    // One hard mission does not cost the game its street events and companions.
    const a = openStep(s, report([stuckAt(s, "m3_runner")]), tried);
    expect(a.kind).toBe("cut_story");
    expect(a.spec.quests.some((q) => q.id === "m3_runner")).toBe(false);
    expect(a.spec.open!.life!.events).toBeGreaterThan(0);
    expect(tried.get(CUTS)).toBe(1);
    // A second one failing points at the world: it is made quiet first, and only then is the mission cut.
    const b = openStep(a.spec, report([stuckAt(a.spec, "m4_witness")]), tried);
    expect(b.kind).toBe("quiet");
    expect(b.spec.quests.some((q) => q.id === "m4_witness")).toBe(true);
    expect(b.spec.open!.life!.events).toBe(0);
    const cut2 = openStep(b.spec, report([stuckAt(b.spec, "m4_witness")]), tried);
    expect(cut2.kind).toBe("cut_story");

    const t = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
    const fin = t.quests[qi(t, "m6_finale")]!;
    fin.stages.unshift({ text: "Talk to Rook", objective: { type: "talk", ref: "rook_tamsin", to: "", n: 1 }, then: [] } as never);
    const sp = parseSpec(t);
    const fi = qi(sp, "m6_finale");
    const lost: Issue = err("playtest.open_mission_stuck", `quests[${fi}].stages[0]`, "(m6_finale, finale, seed 1) is stuck");
    const triedF = new Map<string, number>([["m6_finale", 3], [QUIET, 1]]);
    const c = openStep(sp, report([lost]), triedF);
    expect(c.kind).toBe("plain");
    expect(triedF.has(PLAIN)).toBe(true);
    expect(c.spec.quests.find((q) => q.id === "m6_finale")!.stages.map((x) => x.objective.type)).toEqual(["reach", "defeat"]);
    // Tried once: nothing more for the finale, so the ladder moves on to the sure path.
    expect(openStep(c.spec, report([lost]), triedF).kind).toBe("none");
  });
});

describe("stages built on the new objectives become plain visits before a mission is cut", () => {
  const stuckOn = (s: GameSpec, id: string, k: number): Issue => err("playtest.open_mission_stuck", `quests[${qi(s, id)}].stages[${k}]`, `(${id}, story, seed 1) is stuck`);

  it("a buy stage the bot cannot finish becomes a visit to the place, which is handed over", () => {
    const s = busyCity();
    const k = s.quests[qi(s, "m4_witness")]!.stages.length - 1;
    const r = openStep(s, report([stuckOn(s, "m4_witness", k)]), new Map([["m4_witness", 1]]));
    expect(r.kind).toBe("simplify");
    const st = r.spec.quests.find((q) => q.id === "m4_witness")!.stages[k]!;
    expect(st.objective).toMatchObject({ type: "reach", ref: s.properties![0]!.at });
    expect(st.then.some((a) => a.do === "give_property" && a.ref === "pier_loft")).toBe(true);
    expect(r.spec.open!.life!.events).toBeGreaterThan(0);
  });

  it("a tail becomes a walk to where it led, and a job stage a visit to the job's place", () => {
    const s = structuredClone(busyCity()) as GameSpec;
    const to = s.regions.find((x) => x.layout === "top_open")!.landmarks[0]!.id;
    s.jobs![0]!.at = to;
    const m3 = s.quests[qi(s, "m3_runner")]!;
    m3.stages[0] = { ...m3.stages[0]!, objective: { type: "tail", ref: "dix_halloran", to, n: 1 }, fail: [{ kind: "spotted", ref: "", n: 0 }], timer: 2 };
    const m2 = s.quests[qi(s, "m2_hot_cargo")]!;
    m2.stages[0] = { ...m2.stages[0]!, objective: { type: "job", ref: "night_cabs", to: "", n: 2 } };
    const sp = parseSpec(s);
    const r = openStep(sp, report([stuckOn(sp, "m3_runner", 0), stuckOn(sp, "m2_hot_cargo", 0)]), new Map([["m3_runner", 1], ["m2_hot_cargo", 1]]));
    const tail = r.spec.quests.find((q) => q.id === "m3_runner")!.stages[0]!;
    expect(tail.objective).toMatchObject({ type: "reach", ref: to });
    expect(tail.fail ?? []).toEqual([]);
    expect(tail.timer).toBeUndefined();
    expect(r.spec.quests.find((q) => q.id === "m2_hot_cargo")!.stages[0]!.objective).toMatchObject({ type: "reach", ref: to });
    expect(story(r.spec)).toEqual(story(sp));
  });
});

describe("the strip rung (run4: a finale stage that could not happen and no further rung)", () => {
  it("strips a static error in a story stage, and reports a finale held by its last fight", () => {
    const s = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const m4 = qi(s, "m4_witness");
    const n = s.quests[m4]!.stages.length;
    const r = stripStep(s, report([err("quest.stage_unreachable", `quests[${m4}].stages[0].objective`)]));
    expect(r.kind).toBe("strip");
    expect(r.spec.quests[m4]!.stages.length).toBe(n - 1);
    const fi = qi(s, "m6_finale");
    const fight = report([err("quest.stage_unreachable", `quests[${fi}].stages[1].objective`)]);
    expect(stripStep(s, fight).kind).toBe("none");
    expect(finaleBlocked(s, fight)).toBe(true);
    expect(finaleBlocked(s, report([]))).toBe(false);
  });
});

describe("failed side content after the story is proved", () => {
  it("cuts a failed activity nothing leans on, keeps one another mission requires", () => {
    const s = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const r = cutFailedSide(s, ["a_courier_rounds", "m3_runner"], new Set());
    expect(r.spec.quests.some((q) => q.id === "a_courier_rounds")).toBe(false);
    // Story missions are never cut here.
    expect(story(r.spec)).toEqual(story(s));
    const t = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
    t.quests[qi(t, "a_turf")]!.mission!.requires.push({ kind: "quest", ref: "a_courier_rounds" } as never);
    expect(cutFailedSide(parseSpec(t), ["a_courier_rounds"], new Set()).changes).toEqual([]);
    // A side mission the bot also won is kept.
    expect(cutFailedSide(s, ["a_courier_rounds"], new Set(["a_courier_rounds"])).changes).toEqual([]);
  });

  it("carries the story's playtest issues over with their quest paths renumbered", () => {
    const s = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    const r = cutFailedSide(s, ["a_harbor_sprint"], new Set());
    const issues: Issue[] = [
      { code: "playtest.open_mission_timeout", severity: "warn", path: `quests[${qi(s, "a_harbor_sprint")}].stages[0]`, message: "(a_harbor_sprint, activity, seed 1)" },
      { code: "playtest.open_finale_home", severity: "warn", path: `quests[${qi(s, "a_turf")}]`, message: "x" },
      { code: "ref.missing", severity: "error", path: "x", message: "" },
    ];
    const out = carryPlaytestIssues(s, r.spec, issues);
    expect(out).toHaveLength(1);
    expect(out[0]!.path).toBe(`quests[${qi(r.spec, "a_turf")}]`);
    expect(openStep(r.spec, report([], story(r.spec).map(row)), new Map()).kind).toBe("none");
  });
});
