/**
 * Round D's mystery "Pearls in the Snow" (job fx7w5pie23aahq3h, #272), compiled from its authored sections.
 * Published, it was won by walking to the Long Table: the accusation the narrative wrote (six names in the
 * owner's conversation) was in no stage, and compile had cut its six choices to four, the culprit among the cut.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec } from "@gen/spec";
import { plainTextIssues, runStatic, verify } from "@gen/verify";
import { compile, type Authoring } from "./compile";
import { adoptAccusation, namingQuestions } from "./adopt";
import { enforcePlainText } from "../text/templates";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/hotel-heron.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}
const errors = (spec: Parameters<typeof runStatic>[0]) => runStatic(spec).issues.filter((i) => i.severity === "error" && !i.fixed);
const GUESTS = ["colonel_brask", "vela_hart", "dr_ormond", "lady_marrow", "felix_dunn", "nell_ashby"];

describe("round D's mystery: the accusation is a step of the quest", () => {
  it("all six names the model wrote can be chosen, in two pages, and only the culprit's is right", () => {
    const r = compile(authored());
    const odile = r.spec.dialogues.find((d) => d.id === "odile_dialogue")!;
    const pages = odile.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id));
    expect(pages.length).toBe(2);
    const names = pages.flatMap((n) => n.choices).filter((c) => c.text.startsWith("Accuse "));
    expect(names.map((c) => c.text).sort()).toEqual(["Accuse Colonel Brask", "Accuse Dr. Ormond", "Accuse Felix Dunn", "Accuse Lady Marrow", "Accuse Nell Ashby", "Accuse Vela Hart"]);
    expect(pages.map((n) => n.choices.find((c) => c.text === "Someone else")?.next)).toEqual(["accuse_2", "accuse"]);
    const right = names.filter((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "accused_nell_ashby"));
    expect(right.map((c) => c.text)).toEqual(["Accuse Nell Ashby"]);
    // The line the model wrote for the right name is reached by it; every other name loses.
    expect(right[0]!.next).toBe("right");
    expect(names.filter((c) => c.do.some((a) => a.do === "lose")).length).toBe(5);
  });

  it("the quest ends on the accusation, after the guests are questioned and their clues found", () => {
    const r = compile(authored());
    const q = r.spec.quests.find((x) => x.id === "find_the_pearls")!;
    const types = q.stages.map((s) => `${s.objective.type} ${s.objective.ref}`);
    expect(types[types.length - 1]).toBe("choice accused_nell_ashby");
    for (const g of GUESTS) expect(types.slice(0, -1), g).toContain(`talk ${g}`);
    expect(q.stages.filter((s) => s.objective.type === "collect").length).toBeGreaterThanOrEqual(6);
    // The question waits for the stage before it: never offered in the first talk.
    const odile = r.spec.dialogues.find((d) => d.id === "odile_dialogue")!;
    const start = odile.starts.filter((s) => s.node === "accuse");
    expect(start.length).toBe(1);
    expect(start[0]!.if.some((c) => c.test === "flag" && c.op === "is")).toBe(true);
    expect(start[0]!.if.some((c) => c.ref === "caught_nell")).toBe(false);
    expect(odile.starts[odile.starts.length - 1]!.node).not.toBe("accuse");
    expect(errors(r.spec).map((i) => i.code)).toEqual([]);
    expect(r.repairs.some((x) => x.startsWith("The accusation is now the last step of the quest"))).toBe(true);
    // The win text's "You accused Nell Ashby" is now true: no ending names an act the game lacks.
    expect(plainTextIssues(r.spec).filter((i) => i.code === "text.ending_act")).toEqual([]);
  });

  it("every playtest wins on the recorded seed", async () => {
    const r = compile(authored());
    const { report } = await verify(r.spec, { seeds: [r.spec.meta.seed], noBalance: true });
    expect(report.playtests.length).toBeGreaterThan(0);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => i.code)).toEqual([]);
  }, 120_000);

  it("the compiled game is the one packages/verify plays to both endings", () => {
    const stored = JSON.parse(readFileSync(path.join(__dirname, "../../../verify/src/fixtures/hotel-heron.spec.json"), "utf8"));
    expect(parseSpec(compile(authored()).spec)).toEqual(stored);
  });
});

describe("an accusation whose options leave out the culprit", () => {
  const published = () => {
    // The published game's shape: four names, none of them the culprit, all leading to the "wrong" line.
    const s = parseSpec(compile(authored()).spec);
    const q = s.quests.find((x) => x.id === "find_the_pearls")!;
    q.stages = q.stages.filter((st) => st.objective.type !== "choice");
    const d = s.dialogues.find((x) => x.id === "odile_dialogue")!;
    const all = d.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id)).flatMap((n) => n.choices).filter((c) => c.text.startsWith("Accuse ") && c.text !== "Accuse Nell Ashby");
    d.nodes = d.nodes.filter((n) => n.id !== "accuse_2");
    d.nodes.find((n) => n.id === "accuse")!.choices = all.slice(0, 4).map((c) => ({ ...c, next: "wrong", do: [] }));
    return s;
  };

  it("is rebuilt: the person the win text names gets an option, which is the right one", () => {
    const s = published();
    expect(namingQuestions(s).length).toBe(1);
    const said: string[] = [];
    adoptAccusation(s, (m) => said.push(m));
    const d = s.dialogues.find((x) => x.id === "odile_dialogue")!;
    const names = d.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id)).flatMap((n) => n.choices).filter((c) => c.text.startsWith("Accuse "));
    expect(names.length).toBe(5);
    const right = names.filter((c) => c.do.some((a) => a.do === "set_flag" && a.ref === "accused_nell_ashby"));
    expect(right.map((c) => [c.text, c.next])).toEqual([["Accuse Nell Ashby", "right"]]);
    expect(s.quests.find((x) => x.id === "find_the_pearls")!.stages.at(-1)!.objective).toMatchObject({ type: "choice", ref: "accused_nell_ashby" });
    expect(said.some((m) => /nell_ashby added/.test(m))).toBe(true);
    expect(errors(s).map((i) => i.code)).toEqual([]);
  });

  it("blocks when nothing says who is right: the stage waits on a flag no option sets", () => {
    const s = published();
    s.win.text = "The pearls are back in their case.";
    adoptAccusation(s, () => {});
    expect(s.quests.find((x) => x.id === "find_the_pearls")!.stages.at(-1)!.objective).toMatchObject({ type: "choice", ref: "accused_right" });
    expect(errors(s).map((i) => i.code)).toContain("quest.choice_flag_unset");
  });
});

describe("an ending that names an act no step holds", () => {
  it("the published game's win and lose texts are found, and the text pass takes the accusation out of them", () => {
    const s = parseSpec(JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-17/bundles/hotel-heron.json"), "utf8")).spec);
    expect(plainTextIssues(s).filter((i) => i.code === "text.ending_act").map((i) => i.path)).toEqual(["win.text", "lose.text"]);
    enforcePlainText(s);
    expect(plainTextIssues(s).filter((i) => i.code === "text.ending_act")).toEqual([]);
    expect(s.win.text).not.toMatch(/accus/i);
    expect(s.win.text.length).toBeGreaterThan(10);
  });
});

describe("a question with more than four choices in a game that is no mystery", () => {
  it("keeps every choice, in pages with \"Something else\"", () => {
    const a = authored();
    const dlg = (a.narrative as unknown as { dialogues: { id: string; nodes: { id: string; choices: { text: string; next: string }[] }[] }[] }).dialogues.find((d) => d.id === "odile_dialogue")!;
    const node = dlg.nodes.find((n) => n.id === "accuse")!;
    node.choices = ["Tea", "Cocoa", "Soup", "Bread", "Nothing"].map((t) => ({ text: t, next: "end", if: [], do: [{ do: "set_flag", ref: `asked_${t.toLowerCase()}` }] })) as never;
    const r = compile(a);
    const odile = r.spec.dialogues.find((d) => d.id === "odile_dialogue")!;
    const pages = odile.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id));
    expect(pages.flatMap((n) => n.choices.map((c) => c.text))).toEqual(["Tea", "Cocoa", "Soup", "Something else", "Bread", "Nothing", "Something else"]);
  });
});
