/** New games with a defended pylon in a top arena are built with generator version 2; nothing else gets meta.gen (#69 d). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_ARENA_PYLONS, GEN_OWN_GATES, GEN_SECRET_HOLLOW, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { hasDefendedArenaPylon, hasGatedChoice, settleGenVersion } from "./gen";

const recompile = (spec: GameSpec) => {
  const d = decompile(spec);
  return compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
};

describe("generator version (meta.gen)", () => {
  it("a compiled game with a defended pylon in a top arena gets GEN_ARENA_PYLONS", () => {
    const file = path.join(__dirname, "../../smoke-results/regional-check/a_twin_stick_shooter_where_a_tiny_robot_defends.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(spec.meta.gen).toBeUndefined();
    expect(hasDefendedArenaPylon(spec)).toBe(true);
    const s = structuredClone(spec);
    settleGenVersion(s);
    expect(s.meta.gen).toBe(GEN_ARENA_PYLONS);
    expect(recompile(spec).meta.gen).toBe(GEN_ARENA_PYLONS);
  });

  it("a compiled side-view game with a hub gets GEN_SECRET_HOLLOW, and a stored one keeps what it has", () => {
    const file = path.join(__dirname, "../../../../docs/study/2026-12-16/bundles/tide-knight.json");
    const spec = parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
    expect(spec.meta.gen).toBeUndefined();
    expect(recompile(spec).meta.gen).toBe(GEN_SECRET_HOLLOW);
  });

  it("a side-view region with a free way and a gated way needs GEN_OWN_GATES", () => {
    const s = structuredClone(FIXTURES.side_emberwake!);
    expect(hasGatedChoice(s)).toBe(false);
    s.regions[0]!.connections.push({ to: s.regions[2]!.id });
    expect(hasGatedChoice(s)).toBe(true);
    settleGenVersion(s);
    expect(s.meta.gen).toBe(GEN_OWN_GATES);
  });

  it("no fixture gets one, so their compiled specs are unchanged", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      expect(hasDefendedArenaPylon(s), name).toBe(false);
      if (!s.open) expect(recompile(s).meta.gen, name).toBeUndefined();
    }
  });
});
