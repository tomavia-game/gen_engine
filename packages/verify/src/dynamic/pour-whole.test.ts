import { describe, expect, it } from "vitest";
import { signatureFits, type FinaleKind, type GameSpec, type Signature, type SubstanceId } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { playthrough } from "./playtest";
import { proofOf } from "./sites/stage";

const jar = (view: "side" | "top", substance: SubstanceId, extra: Partial<Signature>): GameSpec => {
  const spec = structuredClone(view === "side" ? FIXTURES.side_emberwake! : FIXTURES.top_lanternfox!);
  spec.signature = { name: "The Jar", rule: "", lesson: "", power: "pour", substance, use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...extra };
  for (const b of spec.bosses) b.toughness = 1;
  return spec;
};

const RUNS: ["side" | "top", SubstanceId, FinaleKind, Partial<Signature>][] = [
  ["side", "fire", "escape", { limit: "charges" }],
  ["top", "water", "mastery", { use: "hold" }],
  ["side", "cold", "mastery", { limit: "cooldown" }],
  ["top", "charge", "siege", { twists: [{ region: "marsh_road", twist: "borrowed" }] }],
  ["side", "smoke", "duel", { twists: [{ region: "frozen_stair", twist: "faster" }] }],
  ["top", "oil", "escape", { twists: [{ region: "mill_cellars", twist: "foes_have_it" }] }],
];

describe("a stored game given something to pour", () => {
  it.each(RUNS)("%s view with %s and a %s finale is won, and only with it", (view, substance, finale, extra) => {
    const spec = jar(view, substance, { finale, ...extra });
    expect(signatureFits(spec.signature!, view)).toBe(true);
    const world = buildWorld(spec, 1);
    const { bot, run } = playthrough(spec, world, { seed: 1, hints: { flags: new Set(), steps: [] } });
    const { proof, open } = proofOf(spec, world, bot.sites!, 1);
    if (process.env.POUR_LOG) console.log(view, substance, run.result.outcome, Math.round(run.result.seconds), JSON.stringify(proof), [...bot.sites!.tries.values()].map((t) => `${t.kind}x${t.tries}`).join(" "));
    expect(run.result.outcome, run.log.slice(-8).join("\n")).toBe("won");
    expect(open).toEqual([]);
    expect(proof).toMatchObject({ finale: true, passed: proof.sites, regions: 3, without: "blocked" });
  }, 180_000);
});
