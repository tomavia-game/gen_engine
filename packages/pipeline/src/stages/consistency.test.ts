/**
 * The consistency pass in the pipeline (stages/consistency.ts): code fixes for drop_tool,
 * count_unmet and choice_unset; dialogue promises to the text repair with the reason, the
 * helper's rewrite as the fallback; and the pass after the ladder, which keeps a code fix
 * only when static verification finds nothing new.
 */
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type Issue, type VerifyReport } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { consistencyFindings, repeatedCrafts, storyOrder, strayItems } from "@gen/verify";
import { fogboundExcerpt } from "@gen/verify/testkit";
import { codeConsistency, consistencyFix, dropRepeatedCrafts, promiseFallback, promiseLines, settleConsistency, strangerInStage, walkToolTiers } from "./consistency";
import { finalText } from "../text/final";
import { keyForPath } from "../text/keys";
import { promiseFallbackFixes, withPromiseCandidates } from "../text/pass";

const city = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_saltmarrow!));
const vale = (): GameSpec => parseSpec(structuredClone(OPEN_FIXTURES.open_sundered_vale!));
const quest = (s: GameSpec, id: string) => s.quests.find((q) => q.id === id)!;
const codes = (s: GameSpec) => consistencyFindings(s).map((f) => f.code);
const report = (issues: Issue[] = []): VerifyReport => ({ ok: true, issues, playtests: [], checklist: [], balance: {} }) as unknown as VerifyReport;

/** Rook (who gives no mission dialogue in the fixture) gets a line; m3 is made Rook's so the line is a giver's. */
function promising(text: string): GameSpec {
  const s = city();
  s.dialogues.push({ id: "rook_talk", starts: [{ node: "a", if: [] }], nodes: [{ id: "a", who: "rook_tamsin", text, emote: "neutral", next: "end", choices: [], do: [] }] });
  s.npcs.find((n) => n.id === "rook_tamsin")!.dialogue = "rook_talk";
  return s;
}

describe("code fixes", () => {
  it("a block that drops a tool drops a material instead", () => {
    const s = vale();
    s.blocks![0]!.drops.push({ item: "wood_axe", n: 1 });
    expect(codes(s)).toContain("open.drop_tool");
    const r = codeConsistency(s);
    expect(codes(r.spec)).not.toContain("open.drop_tool");
    expect(r.changes[0]).toMatch(/^open\.drop_tool at blocks\[0\]\.drops\[1\]/);
  });

  it("a count the world cannot meet asks for what exists", () => {
    const s = city();
    quest(s, "m2_hot_cargo").stages[2]!.objective.n = 4;
    const r = codeConsistency(s);
    expect(quest(r.spec, "m2_hot_cargo").stages[2]!.objective.n).toBe(1);
    expect(codes(r.spec)).not.toContain("open.count_unmet");
  });

  it("a choice nobody is asked becomes a talk, or is set by a dialogue choice", () => {
    const sets = (sp: GameSpec, flag: string) =>
      sp.dialogues.some((d) => d.nodes.some((n) => n.who === "bramble" && n.choices.some((c) => c.do.some((a) => a.do === "set_flag" && a.ref === flag))));
    // Bramble puts a choice to the player in the reference game (stay or leave): one of its options sets the flag.
    const s = vale();
    quest(s, "s_lanterns").stages[0]!.objective = { type: "choice", ref: "lit_the_way", to: "", n: 1 };
    expect(sets(s, "lit_the_way")).toBe(false);
    const r = codeConsistency(s);
    expect(quest(r.spec, "s_lanterns").stages[0]!.objective).toMatchObject({ type: "choice", ref: "lit_the_way" });
    expect(sets(r.spec, "lit_the_way")).toBe(true);
    expect(codes(r.spec)).not.toContain("open.choice_unset");
    // Without any choice in Bramble's conversations, the stage becomes a talk with Bramble.
    const t = vale();
    for (const d of t.dialogues) for (const n of d.nodes) if (n.who === "bramble") n.choices = [];
    quest(t, "s_lanterns").stages[0]!.objective = { type: "choice", ref: "lit_the_way", to: "", n: 1 };
    const u = codeConsistency(t);
    expect(quest(u.spec, "s_lanterns").stages[0]!.objective).toMatchObject({ type: "talk", ref: "bramble" });
    expect(codes(u.spec)).not.toContain("open.choice_unset");
  });

  it("a stage that names a companion or a giver it does not ask for gets its text from the objective", () => {
    // Both reference games name no stranger: "Rook's Garage" is a place, a talk stage names whom it asks for.
    for (const s of [city(), vale()]) expect(strangerInStage(s).changes).toEqual([]);
    const s = city();
    const q = quest(s, "m5b_ledger");
    const si = q.stages.findIndex((x) => x.objective.type === "defeat");
    // Benny Quill is a companion; the stage asks for three Nightjar Shooters.
    expect(s.open!.life!.companions.map((c) => c.npc)).toContain("benny_quill");
    q.stages[si]!.text = "Defeat Benny Quill and his crew at Pier Four";
    // A talk stage naming its own target, and one in a mission nobody gives, are left alone.
    const talk = q.stages.findIndex((x) => x.objective.type === "talk");
    q.stages[talk]!.text = "Tell Captain Marrow who gets the ledger";
    const r = codeConsistency(s);
    expect(quest(r.spec, "m5b_ledger").stages[si]!.text).toBe("Defeat 3 Nightjar Shooters at Pier Four in Harbor Row");
    expect(quest(r.spec, "m5b_ledger").stages[talk]!.text).toBe("Tell Captain Marrow who gets the ledger");
    expect(r.changes.some((c) => /named Benny Quill/.test(c))).toBe(true);
    expect(quest(s, "m5b_ledger").stages[si]!.text).toBe("Defeat Benny Quill and his crew at Pier Four"); // not mutated
  });

  it("fixes several problems at once and leaves dialogue promises to the text repair", () => {
    const s = promising("Race me to the pier.");
    quest(s, "m2_hot_cargo").stages[2]!.objective.n = 4;
    const r = codeConsistency(s);
    expect(codes(r.spec)).toEqual(["open.dialogue_promise"]);
    expect(r.changes).toHaveLength(1);
  });

  it("changes nothing in a game without problems, or without an open world", () => {
    expect(codeConsistency(city()).changes).toEqual([]);
    expect(consistencyFix.apply(vale()).changes).toEqual([]);
  });
});

describe("the tool ladder in story order (#25)", () => {
  /** The tools each story mission makes, in story order, as [mission, tool, tier]. */
  const toolCrafts = (s: GameSpec) => storyOrder(s).flatMap((qi) => s.quests[qi]!.stages
    .filter((st) => st.objective.type === "craft" && s.items.find((i) => i.id === st.objective.ref)?.kind === "tool")
    .map((st) => [s.quests[qi]!.id, st.objective.ref, s.items.find((i) => i.id === st.objective.ref)!.n] as const));

  it("Fogbound Isle: the first mission makes the Wood Pick it promises, the stone mission the Stone Pick, each once", () => {
    const authored = fogboundExcerpt();
    const { spec: s, changes } = codeConsistency(authored);
    expect(changes).toContainEqual(expect.stringMatching(/makes the Wood Pick \(tier 1\) instead of the Stone Pick/));
    const first = quest(s, "a_pick_of_driftwood");
    expect(first.stages.map((st) => st.objective.ref)).toEqual(["oak_log", "workbench_item", "wood_pick"]);
    expect(first.stages[2]!.text).toBe("Make the Wood Pick at the Workbench");
    // The description already asked for the Wooden Pick: it stays as written.
    expect(first.desc).toBe(authored.quests.find((q) => q.id === "a_pick_of_driftwood")!.desc);
    const stone = quest(s, "stone_from_fernwood");
    expect(stone.stages.map((st) => st.objective.ref)).toEqual(["stone", "stone_beetle", "furnace_item", "stone_pick"]);
    // Tiers walked in order, each tool asked for once.
    const crafts = toolCrafts(s);
    const tools = crafts.map((c) => c[1]);
    expect(new Set(tools).size).toBe(tools.length);
    const picks = crafts.filter((c) => s.items.find((i) => i.id === c[1])!.ref === "pick").map((c) => c[2]);
    expect(picks).toEqual([...picks].sort((a, b) => a - b));
    expect(picks.slice(0, 2)).toEqual([1, 2]);
    expect(repeatedCrafts(s)).toEqual([]);
    // Text and stages agree once the final text pass has run.
    finalText(s, authored);
    expect(strayItems(s)).toEqual([]);
    // Idempotent: a second pass changes nothing.
    expect(walkToolTiers(s).changes).toEqual([]);
  });

  it("one tier per story mission: a first mission making the Wood Pick and then the Stone Pick leaves the Stone Pick to the stone mission", () => {
    const authored = fogboundExcerpt();
    const first = quest(authored, "a_pick_of_driftwood");
    first.stages.splice(2, 0, { text: "Make the Wood Pick", objective: { type: "craft", ref: "wood_pick", to: "", n: 1 }, then: [] });
    const { spec: s, changes } = codeConsistency(authored);
    expect(changes).toContainEqual(expect.stringMatching(/making the Stone Pick left to the later story mission/));
    expect(quest(s, "a_pick_of_driftwood").stages.map((st) => st.objective.ref)).toEqual(["oak_log", "workbench_item", "wood_pick"]);
    expect(quest(s, "stone_from_fernwood").stages.map((st) => st.objective.ref)).toEqual(["stone", "stone_beetle", "furnace_item", "stone_pick"]);
    expect(repeatedCrafts(s)).toEqual([]);
    expect(walkToolTiers(s).changes).toEqual([]);
  });

  it("a mission that asks for a skipped tier no later mission asks for keeps it", () => {
    const s = fogboundExcerpt();
    const stone = quest(s, "stone_from_fernwood");
    stone.stages = stone.stages.filter((st) => st.objective.ref !== "stone_pick");
    expect(walkToolTiers(s).changes).toEqual([]);
  });

  it("with no lower tier to make, the repeat is dropped and the later description stops asking for it", () => {
    const s = fogboundExcerpt();
    // The player starts with the Wood Pick: the first mission's Stone Pick is the next tier, so the stone mission repeats it.
    s.player.items = [...s.player.items, { item: "wood_pick", n: 1 }];
    const { spec, changes } = codeConsistency(s);
    expect(changes.some((c) => /instead of/.test(c))).toBe(false);
    const stone = quest(spec, "stone_from_fernwood");
    expect(stone.stages.map((st) => st.objective.ref)).toEqual(["stone", "stone_beetle", "furnace_item"]);
    expect(stone.desc).not.toMatch(/craft a Furnace and the Stone Pick/);
    expect(stone.desc).toMatch(/^Gather 6 Stones/);
    // Saying what the pick does is not asking to make it: that sentence stays.
    expect(stone.desc).toMatch(/The Stone Pick breaks the Ironroot Seal\.$/);
    expect(dropRepeatedCrafts(spec).changes).toEqual([]);
  });
});

describe("dialogue promises", () => {
  it("go to the text repair with the line and the reason", () => {
    const s = promising("Steal the courier van. Then race it to the pier.");
    const lines = promiseLines(s);
    expect(lines).toHaveLength(1);
    expect(lines[0]!.text).toBe("Steal the courier van. Then race it to the pier.");
    expect(lines[0]!.problem).toMatch(/promises a "race" step, but none of their missions has it/);
    expect(lines[0]!.problem).toMatch(/Their missions ask only:/);
    const cands = withPromiseCandidates(s, []);
    expect(cands).toEqual([{ path: lines[0]!.path, text: lines[0]!.text, problems: [lines[0]!.problem] }]);
    // A line already listed for another problem gets the reason added.
    const both = withPromiseCandidates(s, [{ path: lines[0]!.path, text: lines[0]!.text, problems: ["too long"] }]);
    expect(both).toHaveLength(1);
    expect(both[0]!.problems).toHaveLength(2);
  });

  it("the helper's rewrite is the fallback, stored by stable key", () => {
    const s = promising("Steal the courier van. Then race it to the pier.");
    const fb = promiseFallback(s);
    expect(fb.spec.dialogues.at(-1)!.nodes[0]!.text).toBe("Steal the courier van.");
    const fixes = promiseFallbackFixes(s);
    const path = `dialogues[${s.dialogues.length - 1}].nodes[0].text`;
    expect(fixes).toEqual({ [keyForPath(s, path)]: "Steal the courier van." });
    expect(Object.keys(fixes)[0]).toBe("dialogues{rook_talk}.nodes{a}.text");
  });
});

describe("after the ladder", () => {
  const passStatic = async (spec: GameSpec) => ({ spec, report: report() });

  it("keeps the model's rewrite when it fixes the line, and marks the issue fixed", async () => {
    const s = promising("Race me to the pier.");
    const issue: Issue = { code: "open.dialogue_promise", severity: "warn", path: promiseLines(s)[0]!.path, message: "" };
    let asked = "";
    const r = await settleConsistency({ spec: s, report: report([issue]) }, {
      verifyStatic: passStatic,
      rewrite: async (sp, lines) => {
        asked = lines[0]!.problem;
        return { [keyForPath(sp, lines[0]!.path)]: "Steal the courier van from the docks." };
      },
    });
    expect(asked).toMatch(/race/);
    expect(r.spec.dialogues.at(-1)!.nodes[0]!.text).toBe("Steal the courier van from the docks.");
    expect(r.changes[0]).toMatch(/1 of 1 lines rewritten by the text repair/);
    expect(r.report.issues[0]!.fixed).toBe(true);
  });

  it("falls back to the helper's rewrite when the model leaves the promise in, fails or has no time", async () => {
    const line = "Steal the courier van. Then race it to the pier.";
    for (const deps of [
      { rewrite: async (sp: GameSpec, ls: { path: string }[]) => ({ [keyForPath(sp, ls[0]!.path)]: "Race to the pier, then steal the van." }) },
      { rewrite: async () => { throw new Error("timeout"); } },
      { rewrite: async () => ({}), canRewrite: () => false },
    ]) {
      const r = await settleConsistency({ spec: promising(line), report: report() }, { verifyStatic: passStatic, ...deps });
      expect(promiseLines(r.spec)).toEqual([]);
      expect(r.changes.some((c) => c.startsWith("fallback: open.dialogue_promise"))).toBe(true);
    }
  });

  it("keeps a code fix only when static verification finds nothing new", async () => {
    const s = city();
    quest(s, "m2_hot_cargo").stages[2]!.objective.n = 4;
    const ok = await settleConsistency({ spec: s, report: report() }, { verifyStatic: passStatic });
    expect(quest(ok.spec, "m2_hot_cargo").stages[2]!.objective.n).toBe(1);
    const broke = await settleConsistency({ spec: s, report: report() }, {
      verifyStatic: async (spec) => ({ spec, report: report([{ code: "quest.stage_unreachable", severity: "error", path: "quests[1].stages[2]", message: "" }]) }),
    });
    expect(quest(broke.spec, "m2_hot_cargo").stages[2]!.objective.n).toBe(4);
    expect(broke.changes).toEqual([]);
  });

  it("does nothing for a game without an open world", async () => {
    const s = city();
    delete (s as { open?: unknown }).open;
    const r = await settleConsistency({ spec: s, report: report() }, { verifyStatic: passStatic });
    expect(r.changes).toEqual([]);
  });
});
