/** #127: a regional game that promises no fighting places nothing that hurts (Pearls in the Snow's Bell Hound). */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { staticCheck } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { peaceFix } from "./promises";
import { GUARD_LINE } from "./calm";

const pearls = () => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-14/bundles/hotel-heron.json", import.meta.url), "utf8")).spec);
/** The same game without its "guards to sneak past" checklist line. */
const unguarded = (): GameSpec => {
  const s = pearls();
  s.brief.checklist = s.brief.checklist.filter((c) => !(c.check === "uses_archetype" && c.ref === "guard"));
  return s;
};
const enemiesOf = (s: GameSpec) => s.regions.flatMap((r) => r.enemies.map((e) => e.enemy));

describe("no fighting means nothing that hurts (#127)", () => {
  it("the stored game is reported (a warning: a stored spec is not rebuilt), the Bell Hound among them", () => {
    const issues = staticCheck(pearls()).issues.filter((i) => i.code === "peace.enemy_hurts");
    expect(issues.some((i) => /Bell Hound/.test(i.message))).toBe(true);
    expect(issues.every((i) => i.severity === "warn")).toBe(true);
    // Its guard (the Night Porter, the brief's guard to sneak past) is not reported.
    expect(issues.some((i) => /Night Porter/.test(i.message))).toBe(false);
  });

  it("Pearls in the Snow, built on a guard to sneak past: loses the Bell Hound and the rest, keeps the Night Porter, and says so", () => {
    const { spec, changes } = peaceFix(false).apply(pearls());
    expect(enemiesOf(spec)).toEqual(["night_porter"]);
    expect(changes).toContain("You asked for no fighting: the Storm Gull and three other creatures that could hurt you were taken out.");
    expect(changes).toContain(GUARD_LINE);
    expect(staticCheck(spec).issues.filter((i) => i.code === "peace.enemy_hurts")).toEqual([]);
  });

  it("without the guard line every enemy goes; the built world spawns none, and nothing dangles", () => {
    const { spec, changes } = peaceFix(false).apply(unguarded());
    expect(enemiesOf(spec)).toEqual([]);
    expect(changes).toContain("You asked for no fighting: the Night Porter and four other creatures that could hurt you were taken out.");
    expect(changes).not.toContain(GUARD_LINE);
    const report = staticCheck(spec);
    expect(report.issues.filter((i) => i.code === "peace.enemy_hurts")).toEqual([]);
    expect(report.issues.filter((i) => i.code.startsWith("ref.") && i.severity === "error" && !i.fixed)).toEqual([]);
    const world = buildWorld(spec, spec.meta.seed);
    expect(Object.values(world.areas).flatMap((a) => a.spawns.filter((s) => s.kind === "enemy" || s.kind === "boss"))).toEqual([]);
  });

  it("a model round that puts an enemy back is calmed again: the peace repair is re-applied to the rebuilt spec", () => {
    const rebuilt = structuredClone(peaceFix(false).apply(pearls()).spec);
    rebuilt.enemies = pearls().enemies;
    rebuilt.regions.find((r) => r.id === "frozen_garden")!.enemies = [{ enemy: "bell_hound", weight: 2 }];
    expect(staticCheck(rebuilt).issues.some((i) => i.code === "peace.enemy_hurts")).toBe(true);
    const again = peaceFix(false).apply(rebuilt);
    expect(enemiesOf(again.spec)).toEqual(["night_porter"]);
    expect(again.changes).toContain("You asked for no fighting: the Bell Hound that could hurt you was taken out.");
  });
});
