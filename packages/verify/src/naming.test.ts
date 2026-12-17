/**
 * The accusation checks (#288) on round D's mystery: the game compiled from its sections is sound; the version an
 * edit published (docs/study/2026-12-17/data/hotel-heron/bundle-v2.json) has a stand that passes the step, a page
 * nothing leads to and a person offered twice.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runStatic } from "./static";
import { accusationFaults, namingQuestions } from "./naming";
import { plainTextIssues } from "./text";

const load = (rel: string): GameSpec => {
  const j = JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));
  return parseSpec(j.spec ?? j);
};
const sound = () => load("./fixtures/hotel-heron.spec.json");
const v2 = () => load("../../../docs/study/2026-12-17/data/hotel-heron/bundle-v2.json");
const codes = (s: GameSpec) => runStatic(s).issues.filter((i) => i.severity === "error" && !i.fixed && i.code.startsWith("accusation.")).map((i) => `${i.code} ${i.path}`);

describe("the accusation a quest waits on", () => {
  it("the game compiled from its sections is sound", () => {
    expect(accusationFaults(sound())).toEqual([]);
    expect(codes(sound())).toEqual([]);
  });

  it("the edited version: the stand, the unreachable page and the person offered twice are errors", () => {
    const s = v2();
    const q = namingQuestions(s);
    expect(q.length).toBe(1);
    expect(q[0]!.orphans.map((n) => n.id)).toEqual(["accuse_2"]);
    const found = codes(s);
    const stand = s.objects.findIndex((o) => o.id === "accuse_switch");
    expect(found).toContain(`accusation.bypass objects[${stand}].flag`);
    expect(found).toContain("accusation.bypass quests[0].stages[5].objective.ref");
    expect(found.filter((c) => c.startsWith("accusation.pages")).length).toBe(2);
  });

  it("an object, a rule or a stage that sets the accusation's flag is an error each", () => {
    const s = sound();
    s.objects.push({ ...s.objects[0]!, id: "stand", type: "switch", name: "Stand", flag: "accused_nell_ashby", item: "", text: "", hidden: false });
    s.rules.push({ id: "shortcut", on: "item_collected", ref: "pass_key", n: 0, if: [], do: [{ do: "set_flag", ref: "accused_nell_ashby", n: 0, at: "", text: "" }], once: true });
    s.quests[0]!.stages[1]!.then.push({ do: "set_flag", ref: "accused_nell_ashby", n: 0, at: "", text: "" });
    const found = accusationFaults(s).map((f) => `${f.code} ${f.path.replace(/\[\d+\]/g, "[]")}`);
    expect(found).toEqual(["accusation.bypass objects[].flag", "accusation.bypass rules[].do", "accusation.bypass quests[].stages[].then"]);
  });

  it("a second right name, or none, is an error", () => {
    const s = sound();
    const d = s.dialogues.find((x) => x.id === "odile_dialogue")!;
    const wrong = d.nodes.find((n) => n.id === "accuse")!.choices[0]!;
    wrong.do = [{ do: "set_flag", ref: "accused_nell_ashby", n: 0, at: "", text: "" }];
    expect(accusationFaults(s).map((f) => f.message)).toEqual([expect.stringMatching(/^2 names of the accusation/)]);
  });

  it("page one that does not lead on to page two is an error", () => {
    const s = sound();
    const d = s.dialogues.find((x) => x.id === "odile_dialogue")!;
    const first = d.nodes.find((n) => n.id === "accuse")!;
    first.choices = first.choices.filter((c) => c.text !== "Someone else");
    expect(accusationFaults(s).map((f) => f.code)).toEqual(["accusation.pages"]);
  });

  it("a later page that repeats the question is not a filler line", () => {
    const s = sound();
    const d = s.dialogues.find((x) => x.id === "odile_dialogue")!;
    expect(d.nodes.find((n) => n.id === "accuse_2")!.text).toBe(d.nodes.find((n) => n.id === "accuse")!.text);
    expect(plainTextIssues(s).filter((i) => i.code === "text.filler_line" && /dialogues\[0\]/.test(i.path))).toEqual([]);
  });

  it("an open world and a game with no naming question are not read", () => {
    const s = sound();
    (s as { open?: unknown }).open = {};
    expect(accusationFaults(s)).toEqual([]);
  });
});
