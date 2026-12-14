import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { probeChoices } from "./choices";

function hotelHeron(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/hotel-heron.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

describe("final-choice probe (#36)", () => {
  it("plays every accusation of the stored hotel-heron game: all three win, so the choice decides nothing", () => {
    const spec = hotelHeron();
    const { issues, outcomes } = probeChoices(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed);
    expect(outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "won", "won"]);
    expect(issues.map((i) => i.code)).toEqual(["choice.decides_nothing"]);
  });

  it("sees two outcomes once the wrong accusations lose", () => {
    const spec = hotelHeron();
    const pick = spec.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!;
    for (const c of pick.choices.slice(1)) {
      c.do = c.do.filter((a) => a.ref !== "accused");
      c.do.push({ do: "lose", ref: "", n: 0, at: "", text: "The guest is innocent. The case is lost. Try again." });
    }
    const { issues, outcomes } = probeChoices(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed);
    expect(outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "lost", "lost"]);
    expect(issues).toEqual([]);
  });
});
