/**
 * A district reached only through a special region (issue #268, lagoon-cup of round D: Sunbar Lagoon hung from
 * the dungeon "The Great Lock", whose one door was in Copper Reach, so no way led into it). Reduced fixture: the
 * city reference game with Cinder Yards joined only to the Nightjar Tower (door in the Glass Mile).
 */
import { describe, expect, it } from "vitest";
import { districtAt, parseSpec, Tile, type GameSpec } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkOpenWorld } from "@gen/worldgen";
import { staticCheck } from "@gen/verify";
import { settleDistrictsBehind } from "./behind";

const city = (): GameSpec => parseSpec(OPEN_FIXTURES.open_saltmarrow!);

function behindTower(): GameSpec {
  const raw = structuredClone(OPEN_FIXTURES.open_saltmarrow!) as GameSpec;
  const r = (id: string) => raw.regions.find((x) => x.id === id)!;
  r("harbor_row").connections = r("harbor_row").connections.filter((c) => c.to !== "cinder_yards");
  r("cinder_yards").connections = [{ to: "nightjar_tower" }] as never;
  r("nightjar_tower").connections.push({ to: "cinder_yards", gate: { kind: "flag", ref: "bridge_down", n: 1 } } as never);
  return parseSpec(raw);
}

/** Districts a walk from the start enters with every door open (water, walls and seal blocks still stop it). */
function walked(spec: GameSpec, seed: number): Set<string> {
  const world = buildWorld(spec, seed);
  const a = world.areas.open!;
  const st = world.areas[world.startArea]!.anchors[world.startAnchor]!;
  const pass = (i: number) => a.tiles[i] === Tile.Empty || a.tiles[i] === Tile.Hazard;
  const seen = new Uint8Array(a.w * a.h);
  const s0 = Math.floor(st.y) * a.w + Math.floor(st.x);
  const q = [s0];
  seen[s0] = 1;
  const out = new Set<string>();
  for (let k = 0; k < q.length; k++) {
    const i = q[k]!;
    const x = i % a.w;
    out.add(districtAt(a, x + 0.5, Math.floor(i / a.w) + 0.5));
    for (const j of [x > 0 ? i - 1 : -1, x < a.w - 1 ? i + 1 : -1, i - a.w, i + a.w]) {
      if (j < 0 || j >= a.w * a.h || seen[j] || !pass(j)) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  return out;
}

const settle = (s: GameSpec) => {
  const fixes: string[] = [];
  settleDistrictsBehind(s, (m) => fixes.push(m));
  return fixes;
};

describe("a district reached only through a special region (#268)", () => {
  it("gets a crossing to the district that holds the region's door, gated as the way in was", () => {
    const s = behindTower();
    const fixes = settle(s);
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toMatch(/cinder_yards was reached only through nightjar_tower, whose door is in glass_mile/);
    const glass = s.regions.find((r) => r.id === "glass_mile")!;
    expect(glass.connections.find((c) => c.to === "cinder_yards")?.gate).toMatchObject({ kind: "flag", ref: "bridge_down" });
    expect(s.regions.find((r) => r.id === "cinder_yards")!.connections.map((c) => c.to)).toContain("glass_mile");
    const spec = parseSpec(s);
    expect(staticCheck(spec).issues.filter((i) => i.severity === "error")).toEqual([]);
    const w = buildWorld(spec, 1);
    expect(checkOpenWorld(spec, w).issues).toEqual([]);
    // With every door open, a walk from the start never reached the yards before, and does now.
    for (const seed of [1, 2]) {
      expect(walked(behindTower(), seed).has("cinder_yards")).toBe(false);
      expect(walked(spec, seed).has("cinder_yards")).toBe(true);
    }
  });

  it("leaves both reference worlds as they are", () => {
    const s = city();
    expect(settle(s)).toEqual([]);
    expect(s).toEqual(city());
    const v = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    expect(settle(v)).toEqual([]);
  });
});
