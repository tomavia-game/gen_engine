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
