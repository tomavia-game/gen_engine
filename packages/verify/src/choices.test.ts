import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { runStatic } from "./static";
import { idleChoices, spoilingLabels } from "./choices";

/** Pearls in the Snow as it shipped (study 2026-12-14, hotel-heron-01): three accusations, every one wins. */
function hotelHeron(): GameSpec {
  const file = path.join(__dirname, "../../../docs/study/2026-12-14/bundles/hotel-heron.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

const codes = (spec: GameSpec) => runStatic(spec).issues.filter((i) => i.code.startsWith("choice.")).map((i) => `${i.code} ${i.path}`);
const pick = (s: GameSpec) => s.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!;

describe("choice.decides_nothing (#36)", () => {
  it("fires on the stored hotel-heron game: every accusation wins", () => {
    const spec = hotelHeron();
    expect(codes(spec)).toContain("choice.decides_nothing quests[0].stages[7].objective");
    const [c] = idleChoices(spec);
    expect(c).toMatchObject({ quest: "find_the_pearls", flag: "accused", dialogue: "mr_bram_talk", node: "pick" });
    const issue = runStatic(spec).issues.find((i) => i.code === "choice.decides_nothing")!;
    expect(issue.severity).toBe("error");
    // The repair model is told exactly what to write.
    expect(issue.hint).toContain('do: "lose"');
  });

  it("warns on labels that state the consequence in brackets", () => {
    const spec = hotelHeron();
    expect(spoilingLabels(spec).map((h) => h.option.index)).toEqual([0, 1, 2]);
  });

  it("is quiet when the wrong options lose", () => {
    const spec = hotelHeron();
    for (const c of pick(spec).choices.slice(1)) c.do.push({ do: "lose", ref: "", n: 0, at: "", text: "The guest is innocent. The case is lost. Try again." });
    expect(codes(spec).filter((c) => c.startsWith("choice.decides"))).toEqual([]);
  });

  it("is quiet when a rule reads the outcome flag", () => {
    const spec = hotelHeron();
    spec.rules.push({ id: "wrong_guest", on: "flag_set", ref: "chose_wrong_guest", n: 0, if: [], do: [{ do: "lose", ref: "", n: 0, at: "", text: "Wrong guest." }], once: true });
    expect(codes(spec).filter((c) => c.startsWith("choice.decides"))).toEqual([]);
  });

  it("is quiet for a plain press-on choice whose options set the same flags", () => {
    const spec = hotelHeron();
    for (const c of pick(spec).choices) c.do = c.do.filter((a) => a.ref === "accused");
    expect(codes(spec)).toEqual([]);
  });

  it("is quiet on the fixture games (regional and open)", () => {
    for (const [name, spec] of Object.entries(FIXTURES)) expect(codes(structuredClone(spec)), name).toEqual([]);
  });
});
