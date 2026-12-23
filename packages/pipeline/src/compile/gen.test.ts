/** New games with a defended pylon in a top arena are built with generator version 2; nothing else gets meta.gen (#69 d). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_ARENA_PYLONS, GEN_ONE_COPY, GEN_OPEN_SECRETS, parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { compile } from "./compile";
import { decompile } from "./decompile";
import { hasDefendedArenaPylon, settleGenVersion } from "./gen";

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

  it("a top-view game whose key item could lie twice, or whose hero cannot break a secret's screen, gets version 3 (#307, #299)", () => {
    const stored = (slug: string) => parseSpec((JSON.parse(readFileSync(path.join(__dirname, `../../../../docs/study/2026-12-23/bundles/${slug}.json`), "utf8")) as { spec: unknown }).spec);
    const night = stored("museum-night"), tiles = stored("pharaoh-tiles");
    expect(night.meta.gen).toBeUndefined();
    expect(tiles.meta.gen).toBeUndefined();
    expect(recompile(night).meta.gen).toBe(GEN_ONE_COPY);
    expect(recompile(tiles).meta.gen).toBe(GEN_OPEN_SECRETS);
    const single = structuredClone(tiles);
    single.objects = single.objects.filter((o) => o.item !== "jackal_key");
    single.weapons.find((w) => w.id === "reed_pen")!.kind = "melee_swing";
    settleGenVersion(single);
    expect(single.meta.gen).toBeUndefined();
  });

  it("no fixture gets one, so their compiled specs are unchanged", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      expect(hasDefendedArenaPylon(s), name).toBe(false);
      if (!s.open) expect(recompile(s).meta.gen, name).toBeUndefined();
    }
  });
});
