import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "../index";

/** Straw Sentinel (study 2026-12-14, pumpkin-watch-02): beats waves ... boss in one top_arena region. */
function pumpkinWatch(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/pumpkin-watch.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}
const bossSpawns = (spec: GameSpec) => Object.values(buildWorld(spec, spec.meta.seed).areas).flatMap((a) => a.spawns.filter((s) => s.kind === "boss"));

describe("top_arena: a boss after the waves (#68)", () => {
  it("lists the boss as a dormant spawn when its beat follows the waves beat", () => {
    const spec = pumpkinWatch();
    expect(bossSpawns(spec).map((s) => [s.ref, !!s.dormant])).toEqual([["harvest_moon_stag", true]]);
  });

  it("keeps the boss live when its beat comes first, or the region runs no waves", () => {
    const first = pumpkinWatch();
    const r = first.regions[0]!;
    r.beats = [...r.beats.filter((b) => b.beat === "boss"), ...r.beats.filter((b) => b.beat !== "boss")];
    expect(bossSpawns(first).map((s) => !!s.dormant)).toEqual([false]);
    const none = pumpkinWatch();
    delete none.regions[0]!.waves;
    expect(bossSpawns(none).map((s) => !!s.dormant)).toEqual([false]);
  });
});
