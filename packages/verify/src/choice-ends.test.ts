import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { finalChoices } from "./choice-ends";
import { probeChoices } from "./dynamic/choices";
import { runStatic } from "./static";

const load = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../docs/study", file), "utf8")) as { spec: unknown }).spec);
const museum = () => load("2026-12-23/bundles/museum-night.json");
const hotel = () => load("2026-12-14/bundles/hotel-heron.json");
const choiceIssues = (s: GameSpec) => runStatic(s).issues.filter((i) => /^choice\.(option|decides)/.test(i.code));
const codes = (s: GameSpec) => choiceIssues(s).map((i) => i.code);
const question = (s: GameSpec) => s.dialogues.find((d) => d.id === "ines_talk")!.nodes.find((n) => n.id === "ines_choice")!;
const outcomes = (s: GameSpec) => probeChoices(s, buildWorld(s, s.meta.seed), s.meta.seed);
const act = (a: { do: string; ref?: string; text?: string }) => ({ ref: "", n: 0, at: "", text: "", ...a }) as GameSpec["rules"][number]["do"][number];

function shared(): GameSpec {
  const s = museum();
  s.quests[0]!.stages[7]!.objective.ref = "painting_choice_made";
  return s;
}
function withEndings(on: "quest_done" | "flag_set", what: "win" | "banner"): GameSpec {
  const s = shared();
  for (const [flag, text] of [["chose_keep_painting", "The painting hangs in your hall."], ["chose_give_painting", "The painting hangs in the museum."]] as const) {
    s.rules.push({
      id: `end_${flag}`, on, ref: on === "quest_done" ? "main_heist" : flag, n: 0, once: true,
      if: on === "quest_done" ? [{ test: "flag", ref: flag, op: "is", n: 0 }] : [], do: [act({ do: what, text })],
    });
  }
  return s;
}

describe("every option of the final choice ends the game (#306)", () => {
  it("fails on the stored museum-night game, where Keep ends nothing in the simulation", () => {
    const s = museum();
    expect(outcomes(s).outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["playing", "won"]);
    const [issue, ...rest] = choiceIssues(s);
    expect(rest).toEqual([]);
    expect(issue).toMatchObject({ code: "choice.option_no_end", severity: "error", path: "dialogues[2].nodes[1].choices[0]" });
    expect(issue!.hint).toContain("do not make an option lose");
    expect(issue!.hint).toContain('is choice "painting_choice_made"');
    expect(issue!.hint).toContain('on: "quest_done", ref: "main_heist"');
  });

  it("on the shared flag with one ending for both answers, the hint asks for an ending per option, not a wrong option", () => {
    const [issue, ...rest] = choiceIssues(shared());
    expect(rest).toEqual([]);
    expect(issue!.code).toBe("choice.decides_nothing");
    expect(issue!.hint).toContain("with a different text for each");
    expect(issue!.hint).not.toContain('do: "lose"');
  });

  it.each([["quest_done", "win"], ["flag_set", "win"], ["flag_set", "banner"]] as const)("accepts a shared flag whose options end apart by a rule on %s with a %s", (on, what) => {
    const s = withEndings(on, what);
    expect(codes(s)).toEqual([]);
    expect(finalChoices(s)[0]).toMatchObject({ kind: "fate", endsApart: true });
    const r = outcomes(s);
    expect(r.outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "won"]);
    expect(r.issues).toEqual([]);
  });

  it("does not count an ending rule whose condition the option rules out", () => {
    const s = museum();
    s.rules.push({ id: "given", on: "flag_set", ref: "painting_choice_made", n: 0, once: true, if: [{ test: "flag", ref: "chose_give_painting", op: "is", n: 0 }], do: [act({ do: "win", text: "Given." })] });
    expect(codes(s)).toEqual(["choice.option_no_end"]);
  });

  it("leaves an option that puts the decision off alone", () => {
    const s = withEndings("quest_done", "win");
    question(s).choices.push({ text: "Not yet, I need to think", next: "end", if: [], do: [] });
    expect(codes(s)).toEqual([]);
  });

  it("takes an answer that only gets a reply for a refusal", () => {
    const s = museum();
    question(s).choices[0]!.do = [];
    expect(finalChoices(s)[0]!.kind).toBe("unclear");
    expect(codes(s)).toEqual([]);
  });

  it("without a flag every answer sets, the kind is unclear and the hint covers both readings", () => {
    const s = museum();
    for (const c of question(s).choices) c.do = c.do.filter((a) => a.ref !== "painting_choice_made");
    expect(finalChoices(s)[0]!.kind).toBe("unclear");
    const [issue] = choiceIssues(s);
    expect(issue!.code).toBe("choice.option_no_end");
    expect(issue!.hint).toContain('do: "lose"');
    expect(issue!.hint).toContain("with a different text for each");
  });
});

describe("which kind of question it is", () => {
  const kindOf = (text: string, labels: [string, string]) => {
    const s = museum();
    const q = question(s);
    q.text = text;
    q.choices.forEach((c, i) => { c.text = labels[i]!; });
    return finalChoices(s)[0]!.kind;
  };
  it("a question with one right answer is a test, a decision is a fate", () => {
    expect(kindOf("Everyone is here. Who took the painting?", ["Pip", "Hollis"])).toBe("test");
    expect(kindOf("Name the thief.", ["Pip", "Hollis"])).toBe("test");
    expect(kindOf("The time has come.", ["Accuse Pip", "Accuse Hollis"])).toBe("test");
    expect(kindOf("You know who took it. Decide what happens to it now.", ["Burn it", "Hand it back"])).toBe("fate");
    expect(kindOf("Who should have the boat?", ["Give it to Pip", "Give it to Hollis"])).toBe("fate");
    expect(kindOf("Which sign means water?", ["The bird", "The wave"])).toBe("test");
    expect(kindOf("Which sign do you think means water?", ["The bird", "The wave"])).toBe("test");
  });

  it.each(["Not that one. Try again.", "Not quite.", "That is not water.", "Think again.", "Guess again.", "Incorrect.", "Wrong."])("a reply that refuses the answer makes it a test: %s", (reply) => {
    const s = museum();
    s.dialogues.find((d) => d.id === "ines_talk")!.nodes.find((n) => n.id === "ines_keep")!.text = reply;
    expect(finalChoices(s)[0]!.kind).toBe("test");
  });
});

describe("an accusation stays a test with one right answer (#36)", () => {
  it("still reports a choice every accusation passes, also when each has its own win text", () => {
    const s = hotel();
    expect(finalChoices(s)[0]!.kind).toBe("test");
    const pick = s.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!;
    pick.choices.forEach((c, i) => c.do.unshift(act({ do: "win", text: `Ending ${i}` })));
    const [issue] = choiceIssues(s);
    expect(issue!.code).toBe("choice.decides_nothing");
    expect(issue!.hint).toContain('do: "lose"');
  });

  it("accepts a wrong name that is refused with a line", () => {
    const s = hotel();
    const pick = s.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!;
    for (const c of pick.choices.slice(1)) c.do = c.do.filter((a) => a.ref !== "accused");
    expect(codes(s)).toEqual([]);
  });

  it("is quiet on the fixture games", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) expect(codes(structuredClone(spec)), name).toEqual([]);
  });
});
