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

describe("moves the game has and signs that add something (#122)", () => {
  it("flags jump in a top-view game without vault and a sign repeating its banner; fixtures are clean", async () => {
    const { plainTextIssues } = await import("./text");
    const codes = new Set(["text.no_such_move", "text.sign_repeats_banner"]);
    for (const [name, spec] of Object.entries(FIXTURES)) expect(plainTextIssues(spec).filter((i) => codes.has(i.code)), name).toEqual([]);
    const s = structuredClone(FIXTURES.top_lanternfox!);
    s.player.abilities = s.player.abilities.filter((a) => a !== "vault");
    s.items = s.items.filter((i) => !(i.kind === "ability" && i.ref === "vault"));
    s.bosses[0]!.phases[0]!.bark = "No more games. Jump out of the way when I slam!";
    const r = s.regions[0]!;
    r.intro = `${r.name}: Beat the Archive Golem for the Vault Key.`;
    s.objects.push({ id: "repeat_sign", type: "sign", name: "Sign", region: r.id, at: "", item: "", flag: "", text: "Beat the Archive Golem for the Vault Key. The Warden's door needs it.", hidden: false });
    const got = plainTextIssues(s).filter((i) => codes.has(i.code)).map((i) => `${i.code} ${i.path}`);
    expect(got).toEqual(["text.no_such_move bosses[0].phases[0].bark", `text.sign_repeats_banner objects[${s.objects.length - 1}].text`]);
    const side = structuredClone(FIXTURES.side_emberwake!);
    side.bosses[0]!.phases[0]!.bark = "Jump over my shockwave!";
    expect(plainTextIssues(side).filter((i) => i.code === "text.no_such_move")).toEqual([]);
  });
});

describe("one toast per event (#120)", () => {
  it("flags a rule toast on the same stage completion as the stage's own toast", async () => {
    const { plainTextIssues } = await import("./text");
    for (const [name, spec] of Object.entries(FIXTURES)) expect(plainTextIssues(spec).filter((i) => i.code === "text.double_toast"), name).toEqual([]);
    const s = structuredClone(FIXTURES.top_lanternfox!);
    const q = s.quests[0]!;
    q.stages[0]!.then.push({ do: "toast", ref: "", n: 0, at: "", text: "Lady Vane lied. Her door is open." });
    s.rules.push({ ...structuredClone(s.rules[0]!), id: "vane_lie_broken", on: "quest_stage", ref: q.id, n: 1, if: [], once: true,
      do: [{ do: "toast", ref: "", n: 0, at: "", text: "Lady Vane's lie is broken. Her room is open." }] });
    expect(plainTextIssues(s).filter((i) => i.code === "text.double_toast").map((i) => i.path)).toEqual([`rules[${s.rules.length - 1}].do[0].text`]);
  });
});

describe("cut-off lines and finished sentences (code review B5)", () => {
  it("no text.cut_off for the reader's four lines; the #93 cuts are still flagged", async () => {
    const { plainTextIssues } = await import("./text");
    const s = structuredClone(FIXTURES.top_lanternfox!);
    const nodes = s.dialogues.flatMap((d) => d.nodes.filter((n) => n.who !== "player"));
    ["Thank you, Captain.", "Yes, sir.", "I think so.", "The answer is no."].forEach((t, i) => (nodes[i]!.text = t));
    expect(plainTextIssues(s).filter((i) => i.code === "text.cut_off")).toEqual([]);
    nodes[0]!.text = "Small kindnesses against a";
    expect(plainTextIssues(s).filter((i) => i.code === "text.cut_off").length).toBe(1);
  });
});
