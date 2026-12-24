import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SIM_GUARD_VIEW, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { checkWorldCounts } from "./dynamic/world";
import { guardedWay, isStealthGame, stealthIssue } from "./stealth";
import { fixture } from "./testkit";

function museum(sim: number): GameSpec {
  const spec = parseSpec(JSON.parse(readFileSync(path.join(__dirname, "../../../docs/study/2026-12-23/bundles/museum-night.json"), "utf8")).spec);
  spec.meta.sim = sim;
  return spec;
}

const isGuard = (s: { kind: string; ref: string }) => s.kind === "enemy" && s.ref === "night_guard";

describe("a stealth game has a guard to pass (#308)", () => {
  it("knows a stealth game by its brief: no fighting, and guards to sneak past", () => {
    const spec = museum(SIM_GUARD_VIEW);
    expect(isStealthGame(spec)).toBe(true);
    spec.brief.checklist = spec.brief.checklist.filter((c) => c.ref !== "guard");
    expect(isStealthGame(spec)).toBe(false);
    expect(isStealthGame(fixture("top_lanternfox"))).toBe(false);
  });

  it("is quiet when a guard's turning view reaches the way to a story step", () => {
    const spec = museum(SIM_GUARD_VIEW);
    const world = buildWorld(spec, spec.meta.seed);
    expect(guardedWay(spec, world).watched.map((w) => w.area)).toContain("grand_galleries");
    expect(stealthIssue(spec, world)).toBeNull();
  });

  it("warns when every guard stands off the way, or none stands anywhere", () => {
    const spec = museum(SIM_GUARD_VIEW);
    const world = buildWorld(spec, spec.meta.seed);
    const seen = new Map(guardedWay(spec, world).watched.map((w) => [`${w.area}/${w.guard}`, w]));
    for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((s) => !isGuard(s) || !seen.has(`${a.id}/${s.uid}`));
    expect(guardedWay(spec, world).guards).toBeGreaterThan(0);
    const i = checkWorldCounts(spec, world, { fix: false }).issues.filter((x) => x.code === "stealth.nothing_to_pass");
    expect(i).toHaveLength(1);
    expect(i[0]!.severity).toBe("warn");
    for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((s) => !isGuard(s));
    expect(stealthIssue(spec, world)!.message).toContain("no guard stands anywhere");
  });

  it("says nothing about a game played by the older rule", () => {
    const spec = museum(3);
    const world = buildWorld(spec, spec.meta.seed);
    for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((s) => !isGuard(s));
    expect(stealthIssue(spec, world)).toBeNull();
  });
});
