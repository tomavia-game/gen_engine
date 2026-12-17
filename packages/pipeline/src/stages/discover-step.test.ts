/**
 * #290: a "find hidden places" step the playtest could not finish cost a whole game, and the creator read "the
 * test player could not find the way to secret". The ladder now has a last form for such a step, and the
 * sentence names every discover target in the game's own words.
 */
import { describe, expect, it } from "vitest";
import { POI_KINDS, parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { goalWords, openFailureReason, openStep } from "./open-ladder";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const report = (issues: Issue[]): VerifyReport => ({ ok: false, issues, playtests: [], checklist: [], balance: {} }) as unknown as VerifyReport;
const lost = (spec: GameSpec, quest: string, stage: number): Issue => ({
  code: "playtest.open_mission_stuck", severity: "error", path: `quests[${spec.quests.findIndex((q) => q.id === quest)}].stages[${stage}]`,
  message: `Mission "x" (${quest}, story, seed 1) is stuck: cannot reach the goal: no walkable path from 1,1 toward 9,9 in open`,
});
/** The city game with a story mission whose stages are given (the first story mission after the opening one). */
function withStages(stages: GameSpec["quests"][number]["stages"]): { spec: GameSpec; id: string } {
  const s = city();
  const q = s.quests.filter((x) => x.mission?.kind === "story")[1]!;
  q.stages = stages;
  return { spec: s, id: q.id };
}
const find = (n: number, ref = "secret") => ({ text: `Find ${n} hidden places`, objective: { type: "discover" as const, ref, to: "", n }, then: [] });
const talk = { text: "Talk to someone", objective: { type: "talk" as const, ref: "rook_tamsin", to: "", n: 1 }, then: [] };

describe("a discover step the playtest cannot finish has a simpler form at every count", () => {
  it("two becomes one; one in a mission with other steps is dropped; one that is the whole mission becomes a talk with its giver", () => {
    // Two hidden places: one.
    let { spec, id } = withStages([find(2), talk]);
    const tried = new Map<string, number>([[id, 1]]); // past the soften rung, which has nothing for a discover step
    let step = openStep(spec, report([lost(spec, id, 0)]), tried);
    expect(step.kind).toBe("simplify");
    expect(step.spec.quests.find((q) => q.id === id)!.stages[0]!.objective).toMatchObject({ type: "discover", n: 1 });
    // One, with another step in the mission: the step goes, the mission stays.
    spec = step.spec;
    step = openStep(spec, report([lost(spec, id, 0)]), tried);
    expect(step.kind).toBe("simplify");
    expect(step.changes.join(" ")).toMatch(/discover stage dropped/);
    expect(step.spec.quests.find((q) => q.id === id)!.stages.map((s) => s.objective.type)).toEqual(["talk"]);
    // One, and it is the whole mission: a talk with the giver; the mission keeps its place in the story.
    ({ spec, id } = withStages([find(1)]));
    const giver = spec.quests.find((q) => q.id === id)!.mission!.giver;
    step = openStep(spec, report([lost(spec, id, 0)]), new Map([[id, 1]]));
    expect(step.kind).toBe("simplify");
    const q = step.spec.quests.find((x) => x.id === id)!;
    expect(q.stages).toHaveLength(1);
    expect(q.stages[0]!.objective).toMatchObject({ type: "talk", ref: giver });
    expect(q.stages[0]!.text).toBe(`Talk to ${step.spec.npcs.find((n) => n.id === giver)!.name}`);
    expect(step.changes.join(" ")).toMatch(/its only stage could not be finished by the playtest; it is a talk with/);
    expect(step.spec.quests.filter((x) => x.mission?.kind === "story").map((x) => x.id)).toEqual(spec.quests.filter((x) => x.mission?.kind === "story").map((x) => x.id));
  });
});

describe("the creator's sentence names a discover target in the game's own words", () => {
  const refs = ["secret", "collectible", "", ...Object.keys(POI_KINDS), "landmark"];

  it("for every kind a discover step can count, one and many: no id, no kind word with an underscore, never the ref itself", () => {
    const s = city();
    for (const ref of refs) for (const n of [1, 3]) {
      const words = goalWords(s, { type: "discover", ref, to: "", n });
      expect(words, `${ref} x${n}`).not.toBe("");
      expect(words, `${ref} x${n}`).not.toMatch(/_/);
      if (ref === "secret" || ref === "collectible") expect(words, `${ref} x${n}`).not.toMatch(new RegExp(`\\b${ref}\\b`));
      expect(words[0], `${ref} x${n}`).toBe(words[0]!.toLowerCase());
    }
    expect(goalWords(s, { type: "discover", ref: "secret", to: "", n: 1 })).toBe("a hidden stash");
    expect(goalWords(s, { type: "discover", ref: "secret", to: "", n: 2 })).toBe("the hidden stashes");
    expect(goalWords(s, { type: "discover", ref: "tower", to: "", n: 2 })).toBe("towers");
    // The collectible by its own name.
    const c = structuredClone(s);
    const item = c.items.find((i) => i.kind === "collectible") ?? c.items[0]!;
    c.open!.explore = { ...(c.open!.explore ?? { interiors: 0, roofs: 0, secrets: 2, loot: [] }), collectible: item.id } as NonNullable<GameSpec["open"]>["explore"];
    expect(goalWords(c, { type: "discover", ref: "collectible", to: "", n: 1 })).toBe(`the ${item.name}`);
  });

  it("the sentence of #290 reads 'a hidden stash', and a target with no name in the game ends the sentence at 'the way'", () => {
    const { spec, id } = withStages([find(1), talk]);
    const told = openFailureReason(spec, report([lost(spec, id, 0)]), [id]);
    expect(told).toMatch(/the test player could not find the way to a hidden stash/);
    expect(told).not.toMatch(/to secret/);
    // A choice stage's flag is an id, not a place: it is not shown.
    const c = withStages([{ text: "Choose", objective: { type: "choice", ref: "t_2_decided", to: "", n: 1 }, then: [] }, talk]);
    const told2 = openFailureReason(c.spec, report([lost(c.spec, c.id, 0)]), [c.id]);
    expect(told2).toMatch(/the test player could not find the way[,)]/);
    expect(told2).not.toMatch(/t_2_decided/);
    // A place keeps its name.
    const lm = spec.regions.flatMap((r) => r.landmarks)[3]!;
    expect(goalWords(spec, { type: "reach", ref: lm.id, to: "", n: 1 })).toContain(lm.name.replace(/^The /, "the "));
  });
});
