import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { evaluateChecklist, madeItems, staticCheck } from "@gen/verify";
import { FIXTURES } from "@gen/spec/fixtures";
import { runVerify } from "../adapters/verify";
import { CostMeter } from "../providers/cost";
import { runPipelineDetailed } from "../run";
import { intake } from "../stages/intake";
import { FakeModels, VirtualClock, fakeHost } from "../testing/fake";
import { makingLine, withMakePromise } from "../stages/making";
import { promiseNotes } from "../stages/promises";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { MAKE_STATION } from "./making";

const ramen = (): GameSpec => parseSpec(JSON.parse(readFileSync(fileURLToPath(new URL("../../../../docs/study/2026-12-23/bundles/ramen-run.json", import.meta.url)), "utf8")).spec);
const REF = "cook ramen bowl";

function build(change: (s: GameSpec) => void = () => {}, ref: string | undefined = REF) {
  const s = ramen();
  change(s);
  const d = decompile(s);
  return compile({ ...d, brief: withMakePromise(d.brief, ref), seed: s.meta.seed });
}
const check = (s: GameSpec) => evaluateChecklist(s).find((r) => s.brief.checklist.find((c) => c.id === r.id)!.check === "makes_item")!;
const main = (s: GameSpec) => s.quests.find((q) => q.id === s.win.ref)!;
const steps = (s: GameSpec) => main(s).stages.map((x) => [x.objective.type, x.objective.ref, x.objective.to].filter(Boolean).join(" "));

describe("a game that asks the player to cook has something cooked (#321)", () => {
  it("the stored game with the check fails it, and the creator is told", () => {
    const s = ramen();
    s.brief.checklist.push({ id: "c_make", text: "You cook a ramen bowl.", check: "makes_item", ref: REF, n: 0 });
    expect(check(s).pass).toBe(false);
    expect(makingLine(s)).toEqual(["The game was asked to let you cook a ramen bowl. Nothing in it is cooked: no step takes what you gathered, gives you something new for it and has you hand that over."]);
    expect(promiseNotes(s, s).join(" ")).not.toContain("ramen bowl");
  });

  it("its rebuild takes the ingredients at the stall, gives the bowl and ends on handing it over", () => {
    const { spec, repairs } = build();
    expect(steps(spec)).toEqual([
      "talk grandpa_taro", "deliver fresh_noodles grandpa_taro", "collect farm_egg", "collect sea_kelp", "collect silver_fish",
      `deliver farm_egg ${MAKE_STATION}`, `deliver sea_kelp ${MAKE_STATION}`, `deliver silver_fish ${MAKE_STATION}`,
      "choice main_lantern_broth_choice_made", "reach critics_table", "deliver ramen_bowl madame_saffron",
    ]);
    expect(spec.objects.find((o) => o.id === MAKE_STATION)).toMatchObject({ type: "altar", region: "kettle_harbour", at: "ramen_stall" });
    expect(madeItems(spec)).toEqual([{ item: "ramen_bowl", from: ["farm_egg", "sea_kelp", "silver_fish"] }]);
    expect(check(spec).pass).toBe(true);
    expect(makingLine(spec)).toEqual([]);
  });

  it("a rebuild from its own sections keeps every step", () => {
    const first = build((s) => { s.rules.push({ id: "at_the_end", on: "quest_stage", ref: "main_lantern_broth", n: 7, if: [], do: [{ do: "toast", ref: "", n: 0, at: "", text: "The square is quiet." }], once: true }); }).spec;
    expect(first.rules.find((r) => r.id === "at_the_end")!.n).toBe(11);
    const again = compile({ ...decompile(first), seed: 7 }).spec;
    expect(steps(again)).toEqual(steps(first));
    expect(again.rules).toEqual(first.rules);
    expect(again.objects.filter((o) => o.type === "altar")).toHaveLength(1);
  });

  it("without the promise nothing is cooked", () => {
    const d = decompile(ramen());
    const plain = compile({ ...d, seed: 7 }).spec;
    expect(steps(plain).filter((x) => !x.startsWith("choice"))).toEqual(steps(ramen()));
    expect(plain.objects.some((o) => o.id === MAKE_STATION)).toBe(false);
  });

  it("the step names the place, and the step's end gives the bowl and says where it goes", () => {
    const { spec } = build();
    const [eggs, , fish] = main(spec).stages.slice(5, 8);
    expect(eggs!.text).toBe("Bring the Farm Egg to the Cooking Fire at the Ramen Stall");
    expect(eggs!.then).toMatchObject([{ do: "set_flag", ref: "main_lantern_broth_s6_done" }]);
    expect(fish!.then).toMatchObject([{ do: "give_item", ref: "ramen_bowl" }, { do: "toast", text: "You cooked the Ramen Bowl. Bring it to Madame Saffron." }, { do: "set_flag", ref: "main_lantern_broth_choice_open" }, { do: "set_flag", ref: "main_lantern_broth_s8_done" }]);
    expect(main(spec).stages.at(-1)!.text).toBe("Bring the Ramen Bowl to Madame Saffron at Critic's Table");
  });

  it("a finished bowl the model left in a chest is cooked instead", () => {
    const { spec } = build((s) => {
      s.items.push({ ...s.items.find((i) => i.id === "sea_kelp")!, id: "festival_bowl", name: "Festival Bowl", desc: "Bring it to the critic." });
      s.objects.push({ ...s.objects.find((o) => o.id === "harbour_noodle_crate")!, id: "bowl_chest", name: "Bowl Chest", item: "festival_bowl" });
      main(s).stages.at(-1)!.objective = { type: "deliver", ref: "festival_bowl", to: "madame_saffron", n: 1 };
    });
    expect(madeItems(spec).map((m) => m.item)).toEqual(["festival_bowl"]);
    expect(spec.objects.some((o) => o.item === "festival_bowl")).toBe(false);
    expect(spec.items.some((i) => i.id === "ramen_bowl")).toBe(false);
  });

  it("ingredients the quest hands to a cook are cooked by that cook", () => {
    const { spec } = build((s) => {
      for (const st of main(s).stages.slice(2, 5)) st.objective = { type: "deliver", ref: st.objective.ref, to: "grandpa_taro", n: 1 };
    });
    expect(spec.objects.some((o) => o.id === MAKE_STATION)).toBe(false);
    expect(main(spec).stages[4]!.then.some((a) => a.do === "give_item" && a.ref === "ramen_bowl")).toBe(true);
    expect(check(spec).pass).toBe(true);
  });

  it("with one ingredient nothing is invented: the check fails and the line says so", () => {
    const { spec, repairs } = build((s) => { main(s).stages.splice(2, 2); });
    expect(check(spec).pass).toBe(false);
    expect(makingLine(spec)).toHaveLength(1);
    expect(repairs).toContain("making: cook ramen bowl not added: the main quest finds fewer than two ingredients");
  });

  it("an ingredient a gate asks for is never put in the pot", () => {
    const { spec } = build((s) => { s.objects.find((o) => o.id === "square_gate")!.gate = { kind: "items", ref: "silver_fish", n: 1 }; });
    expect(madeItems(spec)[0]!.from).toEqual(["farm_egg", "sea_kelp"]);
  });

  it("the bot plays the mended game to the end, and it cannot be won without one of the ingredients", async () => {
    const { spec } = build();
    expect(staticCheck(spec).issues.filter((i) => i.severity === "error")).toEqual([]);
    const v = await runVerify(spec, {});
    expect(v.report.playtests.length).toBeGreaterThan(0);
    expect(v.report.playtests.map((p) => p.outcome)).toEqual(v.report.playtests.map(() => "won"));
    const less = structuredClone(spec);
    less.objects = less.objects.filter((o) => o.item !== "silver_fish");
    for (const r of less.regions) r.beats = r.beats.filter((b) => b.ref !== "silver_fish");
    expect(staticCheck(less).issues.filter((i) => i.severity === "error").map((i) => i.code)).toContain("quest.item_unobtainable");
  }, 300_000);
});

describe("a run asked to cook (#321)", () => {
  const run = async (prompt: string) => {
    const clock = new VirtualClock();
    const meter = new CostMeter();
    const models = new FakeModels(structuredClone(FIXTURES.top_lanternfox!) as GameSpec, clock, meter);
    const h = fakeHost();
    const i = await intake(prompt, h.host, { models, meter, clock });
    const r = await runPipelineDetailed({ jobId: "j", gameId: "g", prompt, answers: {}, intake: i.state, seed: 7 }, h.host, { models, meter, clock });
    return { r, models, notice: i.notice ?? "" };
  };
  const told = (r: { output: { changes?: string[] } }) => (r.output.changes ?? []).filter((c) => c.startsWith("The game was asked to let you"));

  it("says so on the sheet, asks the brief and the quest writer for it, and keeps it or tells the creator", async () => {
    const { r, models, notice } = await run("A cosy game: gather eggs and cook a stew for the harbour master.");
    expect(notice).toContain("get the finished stew and bring it to someone, once.");
    const user = (label: string) => models.requests.find((q) => q.label === label)!.user;
    expect(user("brief")).toContain("The prompt asks the player to cook a stew.");
    expect(user("skeleton_logic")).toContain("# The stew the player makes");
    expect(user("skeleton_people")).not.toContain("# The stew the player makes");
    const shipped = r.output.bundle.spec;
    expect(told(r)).toHaveLength(check(shipped).pass ? 0 : 1);
  }, 240_000);

  it("a game nobody asked to cook in has no trace of it", async () => {
    const { r, models, notice } = await run("a test game");
    expect(notice).toBe("");
    expect(models.requests.some((q) => JSON.stringify(q.schema).includes("makes_item") || /the player makes|asks the player to/.test(q.user))).toBe(false);
    expect(r.output.bundle.spec.brief.checklist.some((c) => c.check === "makes_item")).toBe(false);
    expect(told(r)).toEqual([]);
  }, 240_000);
});
