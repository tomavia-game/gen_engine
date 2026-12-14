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
    expect(changes).toHaveLength(2);
    // The creator's line (Job.changes).
    expect(changes[1]).toBe('The final choice now decides the ending: choosing anything but "Accuse Mr. Finch" loses.');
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

  /** A choice of two options with different outcome flags nothing reads, at the end of the hotel's main quest. */
  function flavour(labels: [string, string], flags: [string, string], lines: [string, string]): GameSpec {
    const spec = hotelHeron();
    const d = spec.dialogues.find((x) => x.id === "mr_bram_talk")!;
    const p = d.nodes.find((n) => n.id === "pick")!;
    p.choices = p.choices.slice(0, 2);
    p.choices.forEach((c, i) => { c.text = labels[i]!; c.do[0]!.ref = flags[i]!; c.next = i ? "wrong" : "right"; });
    d.nodes.find((n) => n.id === "right")!.text = lines[0];
    d.nodes.find((n) => n.id === "wrong")!.text = lines[1];
    // The win names nobody either option picks.
    spec.win.text = "The night is over and the hotel sleeps.";
    spec.rules.find((r) => r.id === "finch_caught")!.do.forEach((a) => { if (a.text) a.text = "Dawn comes to the hotel."; });
    return spec;
  }

  it("leaves a mercy choice alone: the word list alone never makes an option a loss (review d9)", () => {
    const spec = flavour(["Let the fox escape", "Keep the fox"], ["fox_escaped", "fox_kept"], ["The fox slips away into the snow.", "The fox curls up by the fire."]);
    expect(decideChoices(spec)).toEqual([]);
  });

  it("leaves a flavour verdict alone: 'Declare him innocent' is not a wrong answer by its words", () => {
    const spec = flavour(["Declare him innocent", "Declare him guilty"], ["declared_innocent", "declared_guilty"], ["He is innocent, and he walks free.", "He bows his head."]);
    expect(decideChoices(spec)).toEqual([]);
  });
});
