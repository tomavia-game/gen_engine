/**
 * A boss rush is its bosses (round C, issues #227 and #228).
 *
 * "Just the bosses: skip the walking" (the sheet's structure answer, or the boss rush genre) made a game with a
 * long walk, three waves and a gauntlet room before its bosses, and the power the request asked for "after each
 * win" was in a chest before the first boss or nowhere. Two steps, both for regional games only:
 *
 * - `bossRushBeats`: every region keeps its calm beats and its boss; fights and obstacle courses that are not
 *   the boss are left out, with their waves, and no region is larger than a medium one.
 * - `offerPowerAfterBosses`: when the game has upgrades, beating any boss but the last opens the choice of
 *   three (the engine's `offer_upgrade` action), so the promise is kept by the game and not only by its text.
 *
 * A game of another shape is not touched, so its compiled spec is as before.
 */
import type { GameSpec, Region, Rule } from "@gen/spec";
import type { Axes } from "../authoring/axes";

/** The request is for bosses only: the sheet's structure answer, or the genre itself. */
export const isBossRush = (axes: Pick<Axes, "structure" | "genre">): boolean => axes.structure === "bosses" || axes.genre === "boss_rush";

/** What a boss rush leaves out: every fight that is not the boss, and every obstacle course on the way to it. */
export const WALK_BEATS: ReadonlySet<string> = new Set([
  "platforming", "vertical", "moving_platforms", "hazards", "gauntlet", "combat_room", "ambush", "puzzle", "maze", "waves", "miniboss", "secret",
]);

export function bossRushBeats(regions: Region[], fix: (msg: string) => void): void {
  for (const r of regions) {
    const cut = r.beats.filter((b) => WALK_BEATS.has(b.beat)).map((b) => b.beat);
    if (cut.length) {
      r.beats = r.beats.filter((b) => !WALK_BEATS.has(b.beat));
      fix(`region ${r.id}: a boss rush keeps its bosses and calm beats; left out ${[...new Set(cut)].join(", ")}`);
    }
    if (r.waves) {
      delete r.waves;
      fix(`region ${r.id}: a boss rush has no waves before its boss; removed`);
    }
    if (r.size === "L") r.size = "M";
  }
}

/** The rule id for a boss's reward; stable, so a rebuild writes the same rule. */
export const powerRuleId = (boss: string): string => `power_after_${boss}`.slice(0, 40);

/**
 * `order` is the regions in play order. The last boss in that order ends the game, so it offers nothing.
 * Returns the bosses that now offer a choice.
 */
export function offerPowerAfterBosses(spec: GameSpec, order: readonly string[], fix: (msg: string) => void): string[] {
  if (!spec.upgrades.length) return [];
  const inOrder = order.map((id) => spec.regions.find((r) => r.id === id)?.boss ?? "").filter((b) => b && spec.bosses.some((x) => x.id === b));
  const bosses = [...new Set(inOrder)];
  const rewarded = bosses.slice(0, -1).filter((b) => !spec.rules.some((r) => r.on === "boss_defeated" && r.ref === b && r.do.some((a) => a.do === "offer_upgrade")));
  for (const b of rewarded) {
    const rule: Rule = { id: powerRuleId(b), on: "boss_defeated", ref: b, n: 0, if: [], once: true, do: [{ do: "offer_upgrade", ref: "", n: 0, at: "", text: "" }] };
    spec.rules.push(rule);
  }
  if (rewarded.length) fix(`boss rush: a choice of upgrades after ${rewarded.join(", ")}`);
  return rewarded;
}
