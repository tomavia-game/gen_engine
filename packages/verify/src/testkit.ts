/**
 * Helpers for tests in this package and for later stages' tests: fixture
 * copies, schema-complete builders for mutated entries, and issue matchers.
 */
import {
  Action, Boss, Dialogue, Enemy, Npc, Quest, Region, Rule, WorldObject,
  type GameSpec, type Issue, type Severity,
} from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

/** Input type of a spec schema (what a model writes, before defaults). */
type In<T extends { _zod: { input: unknown } }> = T["_zod"]["input"];

export type FixtureName = "side_emberwake" | "top_lanternfox";

export const fixture = (name: FixtureName): GameSpec => structuredClone(FIXTURES[name]!);

/** Schema-complete entries from partial input (defaults applied by zod). */
export const make = {
  object: (o: In<typeof WorldObject>) => WorldObject.parse(o),
  rule: (r: In<typeof Rule>) => Rule.parse(r),
  action: (a: In<typeof Action>) => Action.parse(a),
  enemy: (e: Omit<In<typeof Enemy>, "look" | "toughness" | "speed" | "power"> & Partial<In<typeof Enemy>>) =>
    Enemy.parse({ look: { tags: "test enemy" }, toughness: 1, speed: 2, power: 1, ...e }),
  boss: (b: Omit<In<typeof Boss>, "look" | "toughness"> & Partial<In<typeof Boss>>) =>
    Boss.parse({ look: { tags: "test boss" }, toughness: 2, ...b }),
  npc: (n: Omit<In<typeof Npc>, "look" | "bible" | "role"> & Partial<In<typeof Npc>>) =>
    Npc.parse({ look: { tags: "test npc" }, role: "tester", bible: { personality: "plain", voice: "plain", wants: "nothing" }, ...n }),
  region: (r: Omit<In<typeof Region>, "biome" | "palette" | "difficulty"> & Partial<In<typeof Region>>) =>
    Region.parse({ biome: "forest", palette: "misty_morning", difficulty: 3, ...r }),
  quest: (q: In<typeof Quest>) => Quest.parse(q),
  dialogue: (d: In<typeof Dialogue>) => Dialogue.parse(d),
};

export interface Want {
  code: string;
  fixed?: boolean;
  severity?: Severity;
  /** Exact path, or a regex the path must match. */
  path?: string | RegExp;
}

export function findIssue(issues: readonly Issue[], w: Want): Issue | undefined {
  return issues.find((i) =>
    i.code === w.code
    && (w.fixed === undefined || !!i.fixed === w.fixed)
    && (w.severity === undefined || i.severity === w.severity)
    && (w.path === undefined || (typeof w.path === "string" ? i.path === w.path : w.path.test(i.path))));
}

export const errors = (issues: readonly Issue[]) => issues.filter((i) => i.severity === "error" && !i.fixed);

export const describeIssues = (issues: readonly Issue[]) =>
  issues.map((i) => `${i.severity}${i.fixed ? "(fixed)" : ""} ${i.code} @${i.path}: ${i.message}`).join("\n");

/**
 * Issue #25's excerpt (Fogbound Isle) on the survival reference game: its first story mission
 * becomes "A Pick of Driftwood" (its description asks for a Wooden Pick, its last stage makes the
 * Stone Pick) and its stone mission becomes "Stone from Fernwood" (gather stone, defeat 2 foes,
 * make the Furnace and the Stone Pick again). The first pick is named "Wood Pick", as in the
 * shipped game. Ids, stages and descriptions follow the excerpt; places and things are the
 * reference game's.
 */
export function fogboundExcerpt(): GameSpec {
  const json = JSON.stringify(FIXTURES.open_sundered_vale!).replace(/"q1_first_light"/g, '"a_pick_of_driftwood"').replace(/"q3_stone"/g, '"stone_from_fernwood"');
  const s = JSON.parse(json) as GameSpec;
  s.items.find((i) => i.id === "wood_pick")!.name = "Wood Pick";
  const first = s.quests.find((q) => q.id === "a_pick_of_driftwood")!;
  first.title = "A Pick of Driftwood";
  first.desc = "Chop wood near Fennick's Clearing and craft a workbench and a Wooden Pick. Bramble pays you and shows you how to mine stone.";
  first.stages = [
    { text: "Gather 6 wood from Oak Trees near Fennick's Clearing", objective: { type: "gather", ref: "oak_log", to: "", n: 6 }, then: [] },
    { text: "Make the Workbench", objective: { type: "craft", ref: "workbench_item", to: "", n: 1 }, then: [] },
    { text: "Make the Stone Pick at the Workbench", objective: { type: "craft", ref: "stone_pick", to: "", n: 1 }, then: [] },
  ];
  const stone = s.quests.find((q) => q.id === "stone_from_fernwood")!;
  stone.title = "Stone from Fernwood";
  stone.desc = "Go to Stonebarrow Hills, mine stone and coal, then craft a Furnace and the Stone Pick. The Stone Pick breaks the Ironroot Seal.";
  stone.stages = [
    { text: "Mine 6 stone in Stonebarrow Hills", objective: { type: "gather", ref: "stone", to: "", n: 6 }, then: [] },
    { text: "Defeat 2 Stone Beetles in Stonebarrow Hills", objective: { type: "defeat", ref: "stone_beetle", to: "", n: 2 }, then: [] },
    { text: "Make the Furnace at the Workbench", objective: { type: "craft", ref: "furnace_item", to: "", n: 1 }, then: [] },
    { text: "Make the Stone Pick at the Workbench", objective: { type: "craft", ref: "stone_pick", to: "", n: 1 }, then: [] },
  ];
  return s;
}
