import type { GameSpec, Region, Rule } from "@gen/spec";
import type { Axes } from "../authoring/axes";

export const isBossRush = (axes: Pick<Axes, "structure" | "genre">): boolean => axes.structure === "bosses" || axes.genre === "boss_rush";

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

export const powerRuleId = (boss: string): string => `power_after_${boss}`.slice(0, 40);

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
