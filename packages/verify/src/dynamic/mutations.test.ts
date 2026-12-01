/**
 * Mutation suite for the dynamic checks: break a generated world or a spec in
 * a way a real generator or model could, and require the playtest, injection
 * or balance stage to catch it and say where and why.
 */
import { Tile, type BuiltWorld } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { describe, expect, it } from "vitest";
import { runStatic } from "../static";
import { fixture } from "../testkit";
import { verify } from "../pipeline";
import { planHints } from "./shared";
import { playthrough, runIssues } from "./playtest";

function setup(name: "side_emberwake" | "top_lanternfox", mutate?: (w: BuiltWorld) => void) {
  const st = runStatic(fixture(name), {});
  const seed = st.spec.meta.seed;
  const world = buildWorld(st.spec, seed);
  mutate?.(world);
  const { run } = playthrough(st.spec, world, { seed, hints: planHints({ static: st }), maxSeconds: 400 });
  return { spec: st.spec, world, run, issues: runIssues(st.spec, world, run, { balanceLater: true }) };
}

function fill(world: BuiltWorld, area: string, x0: number, x1: number, y0: number, y1: number, t: number) {
  const a = world.areas[area]!;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) a.tiles[y * a.w + x] = t;
}

describe("dynamic checks catch real problems", () => {
  it("a wall across the required route is reported with its location", () => {
    const { run, issues } = setup("side_emberwake", (w) => fill(w, "pinewood", 100, 101, 0, 33, Tile.Solid));
    expect(run.result.outcome).toBe("softlock");
    expect(run.result.stuck?.area).toBe("pinewood");
    expect(run.result.stuck!.x).toBeLessThan(100);
    const i = issues.find((x) => x.code === "playtest.unreachable" || x.code === "playtest.softlock");
    expect(i, JSON.stringify(issues)).toBeDefined();
    expect(i!.path).toMatch(/^regions\[0\]/);
    expect(i!.message).toMatch(/pinewood/);
    expect(i!.message).toMatch(/x \d/);
  }, 60_000);

  it("a gap wider than the jump envelope is reported as unreachable", () => {
    const { run, issues } = setup("side_emberwake", (w) => {
      fill(w, "pinewood", 103, 118, 20, 36, Tile.Empty);
      fill(w, "pinewood", 103, 118, 37, 37, Tile.Hazard);
    });
    expect(run.result.outcome).not.toBe("won");
    const i = issues.find((x) => x.code === "playtest.unreachable");
    expect(i, JSON.stringify(issues)).toBeDefined();
    expect(i!.message).toMatch(/jump/);
    expect(run.result.stuck!.x).toBeLessThan(104);
  }, 60_000);

  it("a required NPC without a spawn is named as the stuck objective", () => {
    const { run, issues } = setup("top_lanternfox", (w) => {
      const a = w.areas.marsh_road!;
      a.spawns = a.spawns.filter((s) => s.ref !== "hermit_sedge");
    });
    expect(run.result.outcome).toBe("softlock");
    expect(run.result.stuck!.objective).toMatch(/hermit_sedge/);
    const i = issues.find((x) => x.code === "playtest.objective_stuck");
    expect(i, JSON.stringify(issues)).toBeDefined();
    expect(i!.message).toMatch(/hermit_sedge/);
  }, 60_000);

  it("a boss made far too strong is scaled down by auto-balance or reported", async () => {
    const spec = fixture("top_lanternfox");
    const boss = spec.bosses[0]!;
    boss.toughness = 5;
    for (const p of boss.phases) for (const a of p.attacks) if (a.pattern !== "summon" && a.pattern !== "enrage") a.power = 5;
    const { report } = await verify(spec, {});
    const hp = report.balance["the_unread.hp"] ?? 1;
    const dmg = report.balance["the_unread.damage"] ?? 1;
    const reported = report.issues.some((i) => i.code === "balance.failed" || i.code === "balance.boss_window");
    expect(hp * dmg < 0.8 || reported, JSON.stringify(report.balance)).toBe(true);
    // The fight after balancing was measured and recorded.
    expect(report.playtests.length).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
