import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { finalChoices, runStatic } from "@gen/verify";
import { playFinalOption } from "@gen/verify/choice-play";
import { compile } from "./compile";
import { decideChoices } from "./deciding";
import { decompile } from "./decompile";
import { closingLine, mendFinalFate } from "./fates";

const load = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study", file), "utf8")) as { spec: unknown }).spec);
const museum = () => load("2026-12-23/bundles/museum-night.json");
const errors = (s: GameSpec) => runStatic(s).issues.filter((i) => i.severity === "error" && i.code.startsWith("choice.")).map((i) => i.code);
const play = (spec: GameSpec, option: number) => playFinalOption(spec, finalChoices(spec)[0]!, option);

describe("a final choice with no wrong answer (#306)", () => {
  it("as stored, Keep goes on for ever and only Give wins", () => {
    expect(play(museum(), 0).mode).toBe("playing");
    expect(play(museum(), 1).mode).toBe("won");
    expect(errors(museum())).toEqual(["choice.option_no_end"]);
  });

  it("mended, both answers win, each after its own reply and with its own closing line", () => {
    const { spec, changes } = mendFinalFate(museum());
    expect(changes).toHaveLength(1);
    expect(errors(spec)).toEqual([]);
    expect(spec.quests[0]!.stages[7]!.objective.ref).toBe("painting_choice_made");
    expect(spec.quests[0]!.stages[7]!.text).not.toMatch(/Give/);
    expect(play(spec, 0)).toEqual({ mode: "won", ending: "You chose to keep The Lantern Girl for your family.", reply: "I understand, Ms. Vale. Take it home. It belongs on your wall tonight." });
    expect(play(spec, 1)).toMatchObject({ mode: "won", ending: "You chose to give The Lantern Girl to Curator Ines." });
    expect(runStatic(spec).issues.filter((i) => i.code === "win.bypass")).toEqual([]);
    expect(mendFinalFate(spec).changes).toEqual([]);
  });

  it("every build mends it, so a repair round that narrows the stage to one answer does not reach the player", () => {
    const { spec, repairs } = compile({ seed: museum().meta.seed, ...decompile(museum()) });
    expect(repairs.some((r) => /has no wrong answer; every option now ends the game/.test(r))).toBe(true);
    expect(errors(spec)).toEqual([]);
    expect(finalChoices(spec)[0]!.options.map((o) => o.result)).toEqual(["won", "won"]);
    expect(play(spec, 0).mode).toBe("won");
    expect(play(spec, 0).ending).not.toBe(play(spec, 1).ending);
  });

  it("keeps the endings the game wrote for itself", () => {
    const s = museum();
    s.quests[0]!.stages[7]!.objective.ref = "painting_choice_made";
    for (const [flag, text] of [["chose_keep_painting", "It hangs in your hall."], ["chose_give_painting", "It hangs in the museum."]] as const) {
      s.rules.push({ id: `end_${flag}`, on: "quest_done", ref: "main_heist", n: 0, once: true, if: [{ test: "flag", ref: flag, op: "is", n: 0 }], do: [{ do: "win", ref: "", n: 0, at: "", text }] });
    }
    expect(mendFinalFate(s).spec).toBe(s);
    expect([play(s, 0).ending, play(s, 1).ending]).toEqual(["It hangs in your hall.", "It hangs in the museum."]);
  });

  it("replaces one ending shared by both answers, from a rule or the quest's reward", () => {
    const s = museum();
    const win = { do: "win", ref: "", n: 0, at: "", text: "The night is over." } as const;
    s.quests[0]!.rewards.push({ ...win });
    s.rules.push({ id: "over", on: "quest_done", ref: "main_heist", n: 0, once: true, if: [], do: [{ ...win }] });
    const { spec } = mendFinalFate(s);
    expect(play(spec, 0).ending).toBe("You chose to keep The Lantern Girl for your family.");
    expect(play(spec, 1).ending).toBe("You chose to give The Lantern Girl to Curator Ines.");
  });

  it("does not turn an answer into a loss because the win text names the other one", () => {
    const s = museum();
    s.quests[0]!.stages[7]!.objective.ref = "painting_choice_made";
    s.win.text = "Curator Ines hangs it on her wall.";
    expect(decideChoices(s)).toEqual([]);
  });

  function quiz(over: { ask?: string; reply?: string; flags?: string[] } = {}): GameSpec {
    const s = museum();
    const nodes = s.dialogues.find((d) => d.id === "ines_talk")!.nodes;
    const set = (ref: string) => ({ do: "set_flag", ref, n: 0, at: "", text: "" }) as const;
    const ask = nodes.find((n) => n.id === "ines_choice")!;
    ask.text = over.ask ?? "Which sign means water?";
    ask.choices = [
      { text: "The bird", next: "ines_keep", if: [], do: (over.flags ?? []).map(set) },
      { text: "The wave", next: "ines_give", if: [], do: [set("water_sign_found")] },
    ];
    nodes.find((n) => n.id === "ines_keep")!.text = over.reply ?? "Not that one. Try again.";
    nodes.find((n) => n.id === "ines_give")!.text = "Yes, three waves mean water.";
    s.quests[0]!.stages[7]!.objective.ref = "water_sign_found";
    return s;
  }

  it.each([
    ["a wrong answer that only gets a reply", {}, "test"],
    ["a wrong answer with a neutral flag of its own", { flags: ["picked_bird"] }, "test"],
    ["a question without a question word", { ask: "Point at the sign for water.", flags: ["picked_bird"] }, "test"],
    ["a reply without a word of refusing", { ask: "Point at the sign for water.", reply: "The bird flies over the river.", flags: ["picked_bird"] }, "unclear"],
    ["only a reply, without a word of refusing", { ask: "Point at the sign for water.", reply: "The bird flies over the river." }, "unclear"],
  ] as const)("never makes a quiz's wrong answer win: %s", (_name, over, kind) => {
    const s = quiz({ ...over, flags: [...("flags" in over ? over.flags : [])] });
    expect(finalChoices(s)[0]!.kind).toBe(kind);
    expect(mendFinalFate(s).spec).toBe(s);
    const built = compile({ seed: s.meta.seed, ...decompile(s) }).spec;
    expect(play(built, 0).mode).toBe("playing");
    expect(play(built, 1).mode).toBe("won");
  });

  it("leaves an accusation to the deciding repair", () => {
    const s = load("2026-12-14/bundles/hotel-heron.json");
    expect(mendFinalFate(s).spec).toBe(s);
  });

  it("writes the closing line to the player", () => {
    expect(closingLine("Keep my mother's ring (she stays sad)")).toBe("You chose to keep your mother's ring.");
    expect(closingLine("The harbour is mine")).toBe("Your choice: The harbour is yours.");
  });
});
