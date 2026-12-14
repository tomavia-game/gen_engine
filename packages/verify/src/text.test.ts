import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { checkText, collectText, isFiller, mentions, startsWithVerb, stepsGivenBy, targetOf, TIC, winNames } from "./text";
import { createStaticCheck } from "./static";
import { createVerify, defaultStages } from "./pipeline";
import { fixture } from "./testkit";
import type { TextFinder } from "./context";

const finder: TextFinder = (text) => (/\bHyrule\b/i.test(text) ? [{ match: "Hyrule", note: "franchise place name" }] : []);

describe("text", () => {
  it("collects every player-facing string with a limit", () => {
    const strings = collectText(FIXTURES.top_lanternfox!);
    expect(strings.find((s) => s.path === "meta.title")).toMatchObject({ required: true, max: 60 });
    expect(strings.find((s) => s.path === "dialogues[3].nodes[1].choices[1].text")?.text).toBe("Read it aloud first.");
    expect(strings.some((s) => s.path === "rules[1].do[0].text")).toBe(true);
  });

  it("checkText reports finder hits as protected-name errors", () => {
    const issues = checkText([{ path: "meta.title", text: "Return to Hyrule" }, { path: "x", text: "fine" }], finder);
    expect(issues).toEqual([expect.objectContaining({ code: "text.protected_name", severity: "error", path: "meta.title" })]);
    expect(issues[0]!.hint).toMatch(/original name/);
  });

  it("plain-text helpers: names, filler, verbs, targets and steps", () => {
    expect(mentions("Find my Brass Key in the well", "Brass Key")).toBe(true);
    expect(mentions("Find my key in the well", "Brass Key")).toBe(false);
    expect(mentions("Go to the mill cellars now", "The Mill Cellars")).toBe(true);
    expect(mentions("Talk to Fen at her bakery", "Fen's Bakery")).toBe(true);
    for (const f of ["Bargain, bargain!", "Oh!", "Hm...", "Ah, where was I?", "Yes, yes."]) expect(isFiller(f), f).toBe(true);
    for (const ok of ["Bargain! I sell Heart Buns.", "The mill is north of the road.", "Take the cellar key."]) expect(isFiller(ok), ok).toBe(false);
    expect(TIC.test("and one... with no address")).toBe(true);
    expect(TIC.test("W-what was that?")).toBe(true);
    expect(TIC.test("A well-made key.")).toBe(false);
    expect(startsWithVerb("Deliver Fen's letter")).toBe(true);
    expect(startsWithVerb("Face what waits below")).toBe(false);
    const s = FIXTURES.top_lanternfox!;
    const st = s.quests[0]!.stages;
    expect(targetOf(s, st[1]!.objective)).toMatchObject({ kind: "item", name: expect.stringMatching(/letter/i) });
    expect(targetOf(s, st[5]!.objective)).toMatchObject({ kind: "boss", place: s.regions.find((r) => r.boss === st[5]!.objective.ref)!.name });
    const steps = stepsGivenBy(s, s.npcs.find((n) => n.id === "postmaster_ode")!.dialogue);
    expect(steps[0]).toMatchObject({ stage: 1, recipient: { name: expect.stringMatching(/Fen/) } });
    expect(winNames(s).length).toBeGreaterThan(0);
  });

  it("the finder plugs into staticCheck and verify", async () => {
    const s = fixture("top_lanternfox");
    s.npcs[0]!.bible.voice = "Talks about Hyrule a lot.";
    const { issues } = createStaticCheck({ textFinder: finder })(s);
    expect(issues.some((i) => i.code === "text.protected_name" && i.path === "npcs[0].bible.voice")).toBe(true);
    const v = createVerify({ stages: defaultStages({ textFinder: finder }) });
    expect((await v(s)).report.ok).toBe(false);
  });
});

describe("cut-off lines (#65, #93)", () => {
  it("flags a goal, title, win text or choice that ends mid-phrase, and nothing in the fixtures", async () => {
    const { plainTextIssues } = await import("./text");
    for (const [name, spec] of Object.entries(FIXTURES)) expect(plainTextIssues(spec).filter((i) => i.code === "text.cut_off"), name).toEqual([]);
    const s = structuredClone(FIXTURES.top_lanternfox!);
    s.quests[0]!.title = "Find the Ledger Page at the Room of Mr.";
    s.win.text = "A courier ends up breaking into the spire to restore the";
    s.dialogues[3]!.nodes[1]!.choices[1]!.text = "Give it to Sal (his crew fights beside you, he takes half the";
    const cut = plainTextIssues(s).filter((i) => i.code === "text.cut_off").map((i) => i.path);
    expect(cut).toEqual(["quests[0].title", "win.text", "dialogues[3].nodes[1].choices[1].text"]);
  });
});
