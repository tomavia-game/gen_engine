/**
 * Issue #14 on a generated city: a player with three or five stars can get away, and while the law hunts them
 * nothing hostile first appears where any of the three cameras would show it.
 *
 * The camera radii are the ones the sim's fairness rules use: the chase and first-person cameras draw nothing
 * beyond OPEN_FAIR.view (they fade out across CAMERA.fadeBand inside it), and the overhead camera's far corner on
 * a phone held sideways reaches OPEN_FAIR.hostileEdge further.
 */
import { describe, expect, it } from "vitest";
import { Flag, OPEN_FAIR, parseSpec, type EntityView, type Sim } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { missionPlan } from "../../open/plan";
import { escapeIssues, escapeProbes, escapeRun, hasWantedLevel } from "./escape";

const spec = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
const plan = missionPlan(spec);
const first = plan.missions.find((m) => m.kind === "story")!;

/** What each camera shows around the player, on foot or driving. */
function cameras(driving: boolean): Record<"overhead" | "chase" | "first", number> {
  const view = driving ? OPEN_FAIR.view.drive : OPEN_FAIR.view.foot;
  return { overhead: view + (driving ? OPEN_FAIR.hostileEdge.drive : OPEN_FAIR.hostileEdge.foot), chase: view, first: view };
}

/** Every hostile that first appears (not a crew stepping out of its own car), checked against every camera. */
function watcher() {
  let prev: Set<number> | null = null;
  const bad: string[] = [];
  let seen = 0;
  const hostile = (e: EntityView) => (e.kind === "enemy" || e.kind === "boss" || e.kind === "vehicle") && (e.flags & (Flag.Hostile | Flag.Pursuing)) !== 0 && e.hp > 0;
  const watch = (sim: Sim) => {
    const st = sim.state;
    const now = new Set(st.entities.map((e) => e.id));
    const p = st.entities.find((e) => e.kind === "player");
    if (prev && p && st.areaId === "open") {
      const driving = (p.flags & Flag.Driving) !== 0;
      for (const e of st.entities) {
        if (prev.has(e.id) || !hostile(e)) continue;
        // A crew gets out beside its own car, which came in out of sight.
        if (e.kind !== "vehicle" && st.entities.some((v) => v.kind === "vehicle" && v.id !== e.id && Math.hypot(v.x - e.x, v.y - e.y) < 3)) continue;
        seen++;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        for (const [cam, r] of Object.entries(cameras(driving))) {
          if (d <= r) bad.push(`tick ${st.tick}: ${e.kind} ${e.ref} appeared ${d.toFixed(1)} tiles away, inside the ${cam} camera's ${r} (${driving ? "driving" : "on foot"})`);
        }
      }
    }
    prev = now;
  };
  return { watch, bad, seen: () => seen };
}

describe("escaping the law on a generated city", () => {
  for (const seed of [1, 4]) {
    for (const stars of [3, 5]) {
      it(`seed ${seed}: the bot loses ${stars} stars from the first mission's start, and no hostile appears in view`, () => {
        const w = watcher();
        const r = escapeRun(spec, buildWorld(spec, seed), seed, first, stars, { watch: w.watch });
        expect(r.outcome, `${r.stuck?.note ?? ""}\n${r.log.slice(-20).join("\n")}`).toBe("done");
        expect(r.deaths).toBe(0);
        expect(w.bad).toEqual([]);
      }, 120_000);
    }
  }

  it("at five stars on the run in the open (no building, no garage), pursuers on foot and in cars appear beyond every camera", () => {
    // Outrunning five stars is hard by design; this run is about where the law comes from, not whether it is shaken off.
    const w = watcher();
    const r = escapeRun(spec, buildWorld(spec, 2), 2, first, 5, { outrun: true, cap: 150, watch: w.watch });
    expect(r.drove).toBeGreaterThan(10);
    expect(w.seen()).toBeGreaterThan(10);
    expect(w.bad).toEqual([]);
  }, 120_000);

  it("the escape probes run three and five stars and report nothing when the bot gets away", () => {
    const runs = escapeProbes(spec, buildWorld(spec, 1), 1, plan);
    expect(runs.map((e) => [e.stars, e.outcome])).toEqual([[3, "done"], [5, "done"]]);
    expect(escapeIssues(runs)).toEqual([]);
    // A probe the bot lost is a warning that names the stars and where.
    const lost = { ...runs[1]!, outcome: "lost" as const, stuck: { area: "open", x: 10, y: 20, district: "old_quarter", objective: "escape from 5 stars", note: "the law caught up: the player fell at 5 stars" } };
    const issues = escapeIssues([runs[0]!, lost]);
    expect(issues.map((i) => [i.code, i.severity])).toEqual([["playtest.open_escape_failed", "warn"]]);
    expect(issues[0]!.message).toMatch(/5 stars .*open at x 10, y 20/);
  }, 120_000);

  it("a game without a wanted level makes no probe", () => {
    const vale = parseSpec(OPEN_FIXTURES.open_sundered_vale!);
    expect(hasWantedLevel(vale, 3)).toBe(false);
    expect(escapeProbes(vale, buildWorld(vale, 1), 1, missionPlan(vale))).toEqual([]);
  }, 120_000);
});
