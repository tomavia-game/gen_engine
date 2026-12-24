import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { FACTS, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { evaluateChecklist, factLines, mechanicPromiseHits, promisesFacts, staticCheck } from "@gen/verify";
import { CostMeter } from "../providers/cost";
import { runPipelineDetailed } from "../run";
import { spineFix } from "../stages/fixes";
import { intake } from "../stages/intake";
import { factsLine, promiseNotes } from "../stages/promises";
import { withFactPromise } from "../stages/teach";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { factIssue } from "../text/facts";
import { applyTextFixes } from "../text/keys";
import { refreshText } from "../text/stale";
import { enforcePlainText } from "../text/templates";
import { compile } from "./compile";
import { decompile } from "./decompile";

const pharaoh = (): GameSpec => parseSpec(JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url)), "utf8")).spec);
const PROMPT = "A puzzle game for children about ancient Egypt. Each room teaches me one true fact about Egypt.";
const FACTS_OUT = [
  { region: "sand_gate", fact: "The Great Pyramid of Giza was built as a tomb for a king." },
  { region: "hall_of_writing", fact: "The ancient Egyptians wrote with picture signs called hieroglyphs." },
  { region: "dark_tombs", fact: "The ancient Egyptians made mummies to keep the bodies of the dead." },
  { region: "hall_of_the_sun", fact: "Ra was the ancient Egyptian god of the sun." },
];

function build(facts: { region: string; fact: string }[] | undefined, extraRules: object[] = []) {
  const d = decompile(pharaoh());
  const brief = withFactPromise(d.brief, "Egypt");
  const skeleton = { ...d.skeleton, rules: [...d.skeleton.rules, ...(extraRules as typeof d.skeleton.rules)], ...(facts ? { facts } : {}) };
  return compile({ ...d, brief, skeleton, seed: 7 });
}
const check = (s: GameSpec) => evaluateChecklist(s).find((r) => s.brief.checklist.find((c) => c.id === r.id)!.check === "fact_per_region")!;

describe("one fact in every place (#297)", () => {
  it("every region carries its fact and the check passes", () => {
    const { spec } = build(FACTS_OUT);
    expect(Object.fromEntries(factLines(spec))).toEqual(Object.fromEntries(FACTS_OUT.map((f) => [f.region, f.fact])));
    expect(check(spec).pass).toBe(true);
    expect(factsLine(spec)).toEqual([]);
    expect(spec.rules.find((r) => r.id === "fact_sand_gate")).toMatchObject({ on: "at_time", n: FACTS.startSecond, if: [{ test: "in_region", ref: "sand_gate" }], once: true });
    expect(spec.rules.find((r) => r.id === "fact_dark_tombs")).toMatchObject({ on: "enter_region", ref: "dark_tombs", once: true });
    const facts = spec.rules.flatMap((r, i) => (r.id.startsWith("fact_") ? [`rules[${i}]`] : []));
    expect(staticCheck(spec).issues.filter((i) => facts.some((f) => i.path.startsWith(f)))).toEqual([]);
    expect(mechanicPromiseHits(spec).filter((h) => facts.some((f) => h.path.startsWith(f)))).toEqual([]);
  });

  it("a missing fact and a dropped one fail the check, and the creator's line names the places once", () => {
    const { spec, repairs } = build([{ region: "sand_gate", fact: "Pull the switch with the wavy lines." }, ...FACTS_OUT.slice(1).filter((f) => f.region !== "dark_tombs")]);
    expect(check(spec)).toMatchObject({ pass: false, note: "no fact is shown in Sand Gate, Dark Tombs" });
    expect(factsLine(spec)).toEqual(["The game was asked to teach one fact in each place. These places have none: Sand Gate, Dark Tombs."]);
    expect(promiseNotes(spec, spec).join(" ")).not.toContain("fact");
    expect(repairs).toContain("fact for region sand_gate left out: it is an instruction");
    expect(repairs).toContain("fact for region dark_tombs left out: nothing was written");
  });

  it("a rule the model wrote cannot stand in for a fact", () => {
    const { spec } = build(undefined, [{ id: "fact_sand_gate", on: "enter_region", ref: "sand_gate", n: 0, if: [], do: [{ do: "hint", ref: "", n: 0, at: "", text: "Find Senu." }], once: true }]);
    expect(factLines(spec).size).toBe(0);
    expect(spec.rules.some((r) => r.id === "rule_sand_gate")).toBe(true);
  });

  it("the stored game with the check fails it today", () => {
    const s = pharaoh();
    s.brief.checklist.push({ id: "c_facts", text: "A fact in each place.", check: "fact_per_region", ref: "Egypt", n: 0 });
    expect(check(s).pass).toBe(false);
  });

  it("a rebuild from the compiled game's own sections keeps the facts", () => {
    const first = build(FACTS_OUT).spec;
    const d = decompile(first);
    expect(d.skeleton.facts).toHaveLength(4);
    expect(d.skeleton.rules.some((r) => r.id.startsWith("fact_"))).toBe(false);
    expect(factLines(compile({ ...d, seed: 7 }).spec)).toEqual(factLines(first));
  });

  it("the spine and the single place keep the facts of the places they keep", () => {
    const { spec } = build(FACTS_OUT);
    const spine = spineFix(false).apply(spec).spec;
    expect([...factLines(spine).keys()].sort()).toEqual(spine.regions.map((r) => r.id).sort());
    expect(check(spine).pass).toBe(true);
    const single = spineFix(true).apply(spec).spec;
    expect(single.rules.map((r) => r.on)).toEqual(["at_time"]);
    expect(check(single).pass).toBe(true);
  });

  it("no text pass rewords a fact", () => {
    const { spec } = build(FACTS_OUT);
    const at = spec.rules.findIndex((r) => r.id === "fact_dark_tombs");
    const fixed = structuredClone(spec);
    expect(applyTextFixes(fixed, { [`rules[${at}].do[0].text`]: "Find Master Senu." })).toBe(0);
    enforcePlainText(fixed);
    expect(factLines(fixed)).toEqual(factLines(spec));
    const after = structuredClone(spec);
    const authored = structuredClone(spec);
    authored.items.push({ ...authored.items[0]!, id: "mummies", name: "Mummies" });
    refreshText(after, authored);
    expect(factLines(after)).toEqual(factLines(spec));
  });
});

describe("what a fact line may not be (#297)", () => {
  const spec = pharaoh();
  it.each([
    ["", "nothing was written"],
    ["Did the ancient Egyptians build pyramids?", "it is a question"],
    ["Light the torches in the order of the sun.", "it is an instruction"],
    ["The old kings watch you from the walls.", "it speaks to the player"],
    ["Silence, sand and old gold.", "it is not a full statement"],
    ["The stones remember...", "it is not a full statement"],
    ["Master Senu was a scribe in ancient Egypt.", "it is about Master Senu, which is a thing of the game"],
    ["The Golden Scarab was worn as a charm in Egypt.", "it is about Golden Scarab, which is a thing of the game"],
    ["Zelda games made ancient temples famous.", "it holds a protected name"],
    ["x".repeat(91), "it is longer than 90 characters"],
  ])("%s", (text, why) => expect(factIssue(spec, text, "Egypt")).toBe(why));

  it("the same fact twice is one fact", () => {
    expect(factIssue(spec, "The Nile flooded each summer.", "Egypt", ["Each summer the Nile flooded."])).toBe("another place already teaches it");
    expect(factIssue(spec, "The Nile is the longest river in Africa.", "Egypt", ["Ra was the god of the sun."])).toBe("");
  });

  it.each([
    "Light from the Sun takes about eight minutes to reach Earth.",
    "Scarab beetles were lucky charms in ancient Egypt.",
    "Camels store fat in their humps.",
    "Bees make honey from the nectar of flowers.",
    "The ancient Egyptians kept cats and honoured them.",
    ...FACTS_OUT.map((f) => f.fact),
  ])("a plain statement stays: %s", (text) => expect(factIssue(spec, text, "Egypt")).toBe(""));
});

describe("a run asked to teach (#297)", () => {
  const run = async (prompt: string, spec: GameSpec, answers: Record<string, (r: unknown) => unknown> = {}) => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(spec, clock, meter, { answers } as ConstructorParameters<typeof FakeModels>[3]);
    const h = fakeHost();
    const i = await intake(prompt, h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt, answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
    return { r, models };
  };
  const rulesRequest = (m: FakeModels) => m.requests.find((q) => q.label === "rules")!;

  it("asks the rules stage for facts, ships them, and tells the creator which place has none", async () => {
    const spec = structuredClone(FIXTURES.top_lanternfox!) as GameSpec;
    const [first, ...rest] = spec.regions;
    const texts = FACTS_OUT.map((f) => f.fact);
    const rules = decompile(spec).skeleton.rules;
    const { r, models } = await run(PROMPT, spec, { rules: () => ({ rules, facts: rest.map((x, i) => ({ region: x.id, fact: texts[i] ?? "" })) }) });
    const q = rulesRequest(models);
    expect(Object.keys(q.schema.properties!)).toEqual(["rules", "facts"]);
    expect(q.user).toContain("# Facts to teach");
    const shipped = r.output.bundle.spec;
    expect(promisesFacts(shipped)).toBe(true);
    expect(factLines(shipped).size).toBe(Math.min(rest.length, texts.length));
    expect(r.output.changes!.filter((c) => c.startsWith("The game was asked to teach"))).toEqual([expect.stringContaining(first!.name)]);
  }, 240_000);

  it("a game nobody asked to teach has no facts in any request, and no fact rule", async () => {
    const { r, models } = await run("a test game", structuredClone(FIXTURES.top_lanternfox!) as GameSpec);
    expect(Object.keys(rulesRequest(models).schema.properties!)).toEqual(["rules"]);
    expect(models.requests.some((q) => JSON.stringify(q.schema).includes("fact_per_region") || q.user.includes("Facts to teach"))).toBe(false);
    expect(promisesFacts(r.output.bundle.spec)).toBe(false);
  }, 240_000);
});

describe("the subject of the facts check", () => {
  it("is kept through compile, so a fact may name what it teaches", () => {
    const line = build(FACTS_OUT).spec.brief.checklist.find((c) => c.check === "fact_per_region");
    expect(line?.ref).toBe("Egypt");
  });
});
