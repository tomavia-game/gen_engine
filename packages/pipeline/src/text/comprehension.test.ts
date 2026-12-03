/**
 * K1: the honest comprehension check for open worlds. The opening no longer hands the
 * tester the engine's guide line, and each story mission is asked about from what a
 * player sees when it comes up (marker, offer card, the giver's words), in one bounded call.
 */
import { describe, expect, it } from "vitest";
import type { GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import {
  comprehendMissions, firstLook, judgeMissions, MISSION_LOOK_MAX, missionFallbackFixes, missionLooks, missionNote, missionTruth, renderFirstLook,
  renderMissionLooks, truthOf, withMissionCandidates, type MissionsAnswer,
} from "./comprehension";
import type { Run } from "../stages/context";

const city = (): GameSpec => structuredClone(OPEN_FIXTURES.open_saltmarrow!);
const vale = (): GameSpec => structuredClone(OPEN_FIXTURES.open_sundered_vale!);
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;

/** A tester who read every mission right. */
function understood(spec: GameSpec): MissionsAnswer {
  return {
    missions: missionLooks(spec).map((l) => {
      const t = missionTruth(spec, quest(spec, l.quest));
      return { key: l.key, firstStep: t.step, where: t.place || t.district, confusing: "" };
    }),
  };
}

describe("the opening of an open world", () => {
  it("shows the marker as the map labels it, and not the engine's guide line", () => {
    const s = city();
    const look = renderFirstLook(firstLook(s));
    expect(look).toContain('a mission marker labelled "Rook: Wheels of Your Own"');
    expect(look).not.toContain("Guide line");
    expect(look).not.toContain(truthOf(s).firstStep);
  });
});

describe("what the player sees for each story mission", () => {
  it("lists story missions in the order they come up, with their offer card", () => {
    const s = city();
    const looks = missionLooks(s);
    // Nine story missions and the finale, in the order they come up: the whole story fits one call.
    expect(looks.map((l) => l.quest)).toEqual(["m1_wheels", "m2_hot_cargo", "m2b_loft", "m3_runner", "m3b_bagman", "m3c_file", "m4_witness", "m5_relays", "m5b_ledger", "m6_finale"]);
    expect(looks.length).toBeLessThanOrEqual(MISSION_LOOK_MAX);
    expect(looks[0]).toMatchObject({ key: "M1", giver: "Rook", title: "Wheels of Your Own", paths: ["quests[0].desc"] });
    expect(looks.find((l) => l.quest === "m5_relays")!.giver).toBe("Captain Marrow");
    const text = renderMissionLooks(looks);
    expect(text).toContain('M1. Map marker: "Rook: Wheels of Your Own"');
    expect(text).toContain("Offer card:");
    // Never the engine's own instruction for the step.
    expect(text).not.toContain(missionTruth(s, quest(s, "m1_wheels")).step);
  });

  it("shows the giver's words as they stand at that point of the story", () => {
    const looks = missionLooks(vale());
    expect(looks[0]!.lines.join(" ")).toContain("trees first");
    expect(looks[1]!.lines.join(" ")).toContain("Wood, then stone, then iron");
    // Bramble's everyday line, the one that stands once the first mission is done.
    expect(looks[1]!.paths).toEqual(["quests[1].desc", "dialogues[0].nodes[4].text"]);
    expect(vale().dialogues[0]!.nodes[4]!.text).toContain("Wood, then stone, then iron");
  });

  it("asks about at most MISSION_LOOK_MAX missions, so the call stays small", () => {
    const s = city();
    const base = quest(s, "m2_hot_cargo");
    for (let i = 0; i < 10; i++) s.quests.push({ ...structuredClone(base), id: `extra_${i}`, main: false, mission: { ...base.mission!, requires: [] } });
    expect(missionLooks(s)).toHaveLength(MISSION_LOOK_MAX);
  });

  it("knows each first step's target and place for the open objectives", () => {
    const s = city();
    expect(missionTruth(s, quest(s, "m1_wheels"))).toMatchObject({ target: "Courier Van", place: "Pier Four" });
    expect(missionTruth(s, quest(s, "m3_runner"))).toMatchObject({ target: "Syndicate Runner", place: "Glass Plaza" });
    expect(missionTruth(s, quest(s, "m4_witness"))).toMatchObject({ target: "Ines Larkspur" });
    // A side job and a tail have their places too.
    expect(missionTruth(s, quest(s, "m2b_loft"))).toMatchObject({ target: "Gull Cabs", place: "Gull Cabs", district: "Old Quarter" });
    const tail = structuredClone(quest(s, "m5b_ledger"));
    tail.stages.shift();
    expect(missionTruth(s, tail)).toMatchObject({ target: "Vesper Kade", place: "Pier Four" });
    const v = vale();
    expect(missionTruth(v, quest(v, "q1_first_light"))).toMatchObject({ target: "Oak Log", place: "" });
  });

  it("has no story missions to ask about in a regional game", () => {
    expect(missionLooks({ ...city(), open: undefined } as GameSpec)).toEqual([]);
  });
});

describe("judging the answers", () => {
  it("passes a tester who names the target and place, and fails one who cannot tell", () => {
    const s = city();
    const looks = missionLooks(s);
    expect(judgeMissions(s, looks, understood(s)).every((j) => j.pass)).toBe(true);
    const confused = understood(s);
    confused.missions[0] = { key: "M1", firstStep: "unknown", where: "unknown", confusing: "What van?" };
    confused.missions.splice(2, 1); // the tester skipped M3 (A Place of Your Own)
    const js = judgeMissions(s, looks, confused);
    expect(js.filter((j) => !j.pass).map((j) => j.quest)).toEqual(["m1_wheels", "m2b_loft"]);
    expect(js[0]).toMatchObject({ step: false, place: false });
    expect(missionNote("first", js)).toBe(`mission comprehension first: ${looks.length - 2}/${looks.length} understood (not: m1_wheels step place, m2b_loft step place)`);
  });

  it("accepts the district for the place", () => {
    const s = city();
    const looks = missionLooks(s).slice(0, 1);
    const [j] = judgeMissions(s, looks, { missions: [{ key: "M1", firstStep: "Steal the Courier Van", where: "Harbor Row", confusing: "" }] });
    expect(j!.pass).toBe(true);
  });

  it("puts failing missions' offer cards and giver lines into the repair, with what was wrong", () => {
    const s = vale();
    const looks = missionLooks(s);
    const answer = understood(s);
    answer.missions[1] = { key: "M2", firstStep: "unknown", where: "unknown", confusing: "" };
    const js = judgeMissions(s, looks, answer);
    // M2's offer card and its giver's line; the line is already a candidate with a problem of its own.
    const line = looks[1]!.paths[1]!;
    const existing = [{ path: line, text: "x", problems: ["already wrong"] }];
    const cands = withMissionCandidates(s, existing, looks, js);
    expect(cands.map((c) => c.path).sort()).toEqual([line, "quests[1].desc"].sort());
    expect(cands.find((c) => c.path === "quests[1].desc")!.problems[0]).toMatch(/could not tell what "Shelter Before Dark" asks first.*Place 10 Plank Walls|could not tell what .* asks first/);
    expect(cands.find((c) => c.path === line)!.problems).toEqual(["already wrong"]);
    expect(existing[0]!.problems).toEqual(["already wrong"]); // not mutated
  });

  it("falls back to the engine's step at the front of the offer card", () => {
    const s = city();
    const looks = missionLooks(s);
    const answer = understood(s);
    answer.missions[0] = { key: "M1", firstStep: "unknown", where: "unknown", confusing: "" };
    const fixes = missionFallbackFixes(s, judgeMissions(s, looks, answer));
    const step = missionTruth(s, quest(s, "m1_wheels")).step;
    expect(Object.keys(fixes)).toEqual(["quests{m1_wheels}.desc"]);
    expect(fixes["quests{m1_wheels}.desc"]!.startsWith(`${step}.`)).toBe(true);
    expect(fixes["quests{m1_wheels}.desc"]!.length).toBeLessThanOrEqual(200);
  });
});

describe("the call", () => {
  function run(answer: () => Promise<unknown>, calls: string[]): Run {
    return {
      models: { json: async (req: { label: string }) => { calls.push(req.label); return answer(); } },
      clock: { now: () => 0 }, timings: {}, deadline: { callTimeout: (ms: number) => ms }, log: () => {}, notes: [],
    } as unknown as Run;
  }

  it("makes one call for all missions, and gives up quietly when it fails", async () => {
    const s = city();
    const calls: string[] = [];
    const ok = await comprehendMissions(run(async () => understood(s), calls), s);
    expect(calls).toEqual(["comprehension_missions"]);
    expect(ok!.judged.every((j) => j.pass)).toBe(true);
    expect(await comprehendMissions(run(async () => { throw new Error("down"); }, calls), s)).toBeNull();
    expect(await comprehendMissions(run(async () => ({}), calls), { ...s, open: undefined } as GameSpec)).toBeNull();
    expect(calls).toHaveLength(2);
  });
});
