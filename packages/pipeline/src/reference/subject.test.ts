import { describe, expect, it } from "vitest";
import type { ReferenceCard } from "@gen/spec";
import { REFERENCE_TUNING, closest, similarity } from "./similarity";
import { buildPack, queryOf } from "./pack";
import { referenceBlock } from "./block";
import { fixtureCard } from "./testkit";

const axes = { view: "side", genre: "action_platformer", combat: "close", structure: "stages", progression: "abilities", tone: "heroic" };
const ROBOT = "a side-scrolling platformer where a small robot climbs a clock tower and fights a giant gear boss";
const ROBOT_AGAIN = "a tiny wind-up robot climbs a giant clock tower in a side-scrolling platformer, fighting clockwork enemies and a huge boss at the top";
const KNIGHT = "a tiny knight climbs a pine forest mountain to relight a beacon and defeat an ice golem";

/** A card as a game made from `prompt` with these axes would leave (the made parts come from a fixture). */
function cardFor(prompt: string, gameId: string, over: Partial<ReferenceCard> = {}): ReferenceCard {
  const base = fixtureCard("side_emberwake", { withRequest: true });
  const q = queryOf({ axes, prompt, mature: false });
  return { ...base, gameId, what: { ...base.what, axes: q.what.axes, keywords: q.what.keywords, concept: q.what.concept }, ...over };
}
/** Unit vectors with a chosen cosine between them. */
const vec = (cos: number) => ({ model: "m", vector: [cos, Math.sqrt(1 - cos * cos)] });
const unit = { model: "m", vector: [1, 0] };

describe("the subject gate: the same sheet answers are not the same game", () => {
  it("same genre, different subject: nothing is used, offline", () => {
    const q = queryOf({ axes, prompt: ROBOT, mature: false });
    const knight = cardFor(KNIGHT, "knight");
    // Every axis agrees, and that alone used to be 0.65, over the bar.
    expect(similarity(q, knight)).toBeLessThan(REFERENCE_TUNING.useAt);
    expect(closest(q, [knight])).toEqual([]);
    expect(buildPack(q, [knight])).toBeNull();
  });

  it("same genre, same subject: used, offline", () => {
    const q = queryOf({ axes, prompt: ROBOT_AGAIN, mature: false });
    const robot = cardFor(ROBOT, "robot");
    expect(similarity(q, robot)).toBeGreaterThanOrEqual(REFERENCE_TUNING.useAt);
    expect(buildPack(q, [robot, cardFor(KNIGHT, "knight")])!.sources.map((s) => s.gameId)).toEqual(["robot"]);
  });

  it("a card that says its keywords are look tags never passes, whatever overlaps", () => {
    const q = queryOf({ axes, prompt: ROBOT_AGAIN, mature: false });
    const robot = cardFor(ROBOT, "robot");
    expect(similarity(q, robot)).toBeGreaterThanOrEqual(REFERENCE_TUNING.useAt);
    const look = { ...robot, what: { ...robot.what, subject: "look" as const } };
    expect(similarity(q, look)).toBeLessThan(REFERENCE_TUNING.useAt);
    expect(buildPack(q, [look])).toBeNull();
    // The other two labels do not change a score.
    for (const subject of ["request", "text"] as const) expect(similarity(q, { ...robot, what: { ...robot.what, subject } })).toBe(similarity(q, robot));
  });

  it("with embeddings: a cosine as high as different subjects measured (0.915) is not enough; the same subject's (0.975) is", () => {
    const q = queryOf({ axes, prompt: ROBOT, mature: false });
    q.what = { ...q.what, embedding: unit };
    const knight = cardFor(KNIGHT, "knight");
    knight.what = { ...knight.what, embedding: vec(0.915) };
    expect(similarity(q, knight)).toBeLessThan(REFERENCE_TUNING.useAt);
    // A card with no words in common but an embedding as close as the same subject measured is used.
    const same = cardFor(KNIGHT, "same");
    same.what = { ...same.what, embedding: vec(0.975) };
    expect(similarity(q, same)).toBeGreaterThanOrEqual(REFERENCE_TUNING.useAt);
  });

  it("a card held under the bar by the gate still scores above the bar for avoiding names", () => {
    const q = queryOf({ axes, prompt: ROBOT, mature: false });
    expect(similarity(q, cardFor(KNIGHT, "knight"))).toBeGreaterThan(0.35);
  });
});

describe("enemy mixes in the block come from the right card", () => {
  it("the second and third card's mixes name their own archetypes", () => {
    const q = queryOf({ axes, prompt: ROBOT_AGAIN, mature: false });
    const enemy = (archetype: string) => ({ archetype, toughness: 2, speed: 2, power: 2, aggression: 3, element: "none", flying: false });
    const region = (biome: string) => ({ layout: "side_linear", biome, size: "M", difficulty: 2, lighting: "day", weather: "none", beats: ["intro", "boss"], mix: [{ enemy: 0, weight: 2 }, { enemy: 1, weight: 1 }], boss: -1 });
    const made = (a: string, b: string, biome: string) => ({ ...fixtureCard("side_emberwake").made, enemies: [enemy(a), enemy(b)], bosses: [], regions: [region(biome)] });
    const cards = [
      cardFor(ROBOT, "one", { made: made("walker", "flyer", "forest") }),
      cardFor(ROBOT, "two", { made: made("charger", "shooter", "mountain") }),
      cardFor(ROBOT, "three", { made: made("brute", "lobber", "snow") }),
    ];
    const pack = buildPack(q, cards)!;
    expect(pack.sources).toHaveLength(3);
    const block = referenceBlock(pack, "encounters");
    expect(block).toContain("side_linear, forest: walker 2, flyer 1");
    expect(block).toContain("side_linear, mountain: charger 2, shooter 1");
    expect(block).toContain("side_linear, snow: brute 2, lobber 1");
  });
});
