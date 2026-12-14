import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { runStatic } from "@gen/verify";
import { probeChoices } from "@gen/verify/dynamic/choices";
import { buildWorld } from "@gen/worldgen";
import { decideChoices } from "./deciding";
import { decidingFix } from "../stages/repair";

/** Pearls in the Snow as it shipped (study 2026-12-14, hotel-heron-01): three accusations, every one wins. */
function hotelHeron(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/hotel-heron.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}
const pick = (s: GameSpec) => s.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!;
const choiceCodes = (s: GameSpec) => runStatic(s).issues.filter((i) => i.code.startsWith("choice.")).map((i) => i.code);

describe("deciding choice (#36)", () => {
  it("makes the wrong accusations lose with the game's own line; the right one keeps the win", () => {
    const spec = hotelHeron();
    expect(choiceCodes(spec)).toContain("choice.decides_nothing");
    const changes = decideChoices(spec);
    expect(changes).toHaveLength(1);
    const [finch, vane, bram] = pick(spec).choices;
    expect(finch!.text).toBe("Accuse Mr. Finch");
    expect(vane!.text).toBe("Accuse Lady Vane");
    expect(bram!.text).toBe("Accuse Mr. Bram");
    expect(finch!.do.map((a) => a.do)).not.toContain("lose");
    expect(finch!.do.some((a) => a.do === "set_flag" && a.ref === "accused")).toBe(true);
    for (const c of [vane!, bram!]) {
      expect(c.do.some((a) => a.do === "set_flag" && a.ref === "accused")).toBe(false);
      expect(c.do.find((a) => a.do === "lose")?.text).toBe("The guest is innocent. Mr. Finch slips out into the snow with a smile. The case is lost. Try again.");
    }
    expect(choiceCodes(parseSpec(spec))).toEqual([]);
  });

  it("in the simulation, the right accusation wins and each wrong one loses", () => {
    const before = hotelHeron();
    const world = buildWorld(before, before.meta.seed);
    // Old behaviour: every accusation wins.
    expect(probeChoices(before, world, before.meta.seed).outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "won", "won"]);
    const after = decidingFix.apply(before).spec;
    const { issues, outcomes } = probeChoices(after, world, after.meta.seed);
    expect(outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "lost", "lost"]);
    expect(issues).toEqual([]);
  });

  it("does not guess when nothing tells the right option from the wrong ones", () => {
    const spec = hotelHeron();
    const [a, b, c] = pick(spec).choices;
    a!.do[0]!.ref = "chose_finch"; b!.do[0]!.ref = "chose_vane"; c!.do[0]!.ref = "chose_bram";
    b!.next = "right"; c!.next = "right";
    spec.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "right")!.text = "The room goes quiet.";
    spec.rules.find((r) => r.id === "finch_caught")!.do.find((x) => x.do === "banner")!.text = "The case is closed.";
    expect(decideChoices(spec)).toEqual([]);
    expect(choiceCodes(spec)).toContain("choice.decides_nothing");
  });

  it("leaves a choice that already decides alone", () => {
    const spec = hotelHeron();
    decideChoices(spec);
    const again = structuredClone(spec);
    expect(decideChoices(again)).toEqual([]);
    expect(again).toEqual(spec);
  });
});
