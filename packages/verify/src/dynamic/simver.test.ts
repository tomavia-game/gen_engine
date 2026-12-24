import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { SIM_BOSS_BODY, parseSpec, type GameSpec, type Telegraph } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { runStatic } from "../static";
import { planHints } from "./shared";
import { playthrough } from "./playtest";
import { checkBossPhases, checkStages, INJECT_LIMITS } from "./inject";
import { rearStart } from "./combat";

const tickTock = (): GameSpec =>
  parseSpec((JSON.parse(readFileSync(new URL("./human/fixtures/clockwork-mouse.a.json", import.meta.url), "utf8")) as { spec: unknown }).spec);

function injectChecks(spec0: GameSpec, sim: number | undefined, seed?: number) {
  const base = structuredClone(spec0);
  if (sim !== undefined) base.meta.sim = sim;
  const st = runStatic(base, {});
  const spec = st.spec;
  const s = seed ?? spec.meta.seed;
  const world = buildWorld(spec, s);
  const hints = planHints({ static: st });
  const main = playthrough(spec, world, { seed: s, hints });
  const lim = { ...INJECT_LIMITS, budgetMs: 1e9 };
  const bosses = checkBossPhases(spec, world, s, hints, main.bot.bossStarts, lim);
  const stages = checkStages(spec, world, s, hints, main.bot.stageStarts, lim);
  return { bosses: bosses.checks, stages: stages.checks, issues: [...bosses.issues, ...stages.issues] };
}

const failed = (checks: { what: string; pass: boolean; note: string }[]) => checks.filter((c) => !c.pass).map((c) => `${c.what}: ${c.note}`);

describe("the boss body rule (meta.sim 2) on the stored games that lost a check with it switched on globally", () => {
  it("Tick Tock Climb: every Brass Owl phase is won from its start, under version 2 as under version 1", () => {
    for (const sim of [undefined, SIM_BOSS_BODY]) {
      const r = injectChecks(tickTock(), sim);
      expect(r.bosses.map((c) => c.what), `sim ${sim ?? 1}`).toEqual(["brass_owl phase 1", "brass_owl phase 2", "brass_owl phase 3"]);
      expect(failed(r.bosses), `sim ${sim ?? 1}`).toEqual([]);
      expect(r.issues.filter((i) => i.code === "inject.boss_phase"), `sim ${sim ?? 1}`).toEqual([]);
    }
  }, 600_000);

  it("Emberwake, seed 2: the Rime Warden's phases and every main stage, the beacon after the boss included, pass under version 2", () => {
    const r = injectChecks(FIXTURES.side_emberwake!, SIM_BOSS_BODY, 2);
    expect(failed(r.bosses)).toEqual([]);
    expect(r.stages.map((c) => c.what)).toContain("wake_the_flame stage 4");
    expect(failed(r.stages)).toEqual([]);
  }, 600_000);
});

describe("the bot reads a version-2 body dash line (combat.ts rearStart)", () => {
  const boss = { x: 11.2, y: 24, w: 2.4, h: 3 } as Parameters<typeof rearStart>[1];
  const line = (x: number, dir: number, r: number): Telegraph => ({ shape: "line", x, y: 22.5, r, w: 2.8, dir, t: 0.5 });

  it("a line from the body's rear edge is the body's run: from its centre, the line's length less the two half-bodies", () => {
    const r = rearStart(line(10, 0, 6), boss, 22.5)!;
    expect(r.from.x).toBeCloseTo(11.2, 6);
    expect(r.from.y).toBeCloseTo(22.5, 6);
    expect(r.runMax).toBeCloseTo(6 - 2.4, 6);
    const l = rearStart(line(12.4, Math.PI, 3), boss, 22.5)!;
    expect(l.from.x).toBeCloseTo(11.2, 6);
    expect(l.runMax).toBeCloseTo(0.6, 6);
  });

  it("a line that does not start at the body (ahead of it, beside it, or far behind) is not", () => {
    expect(rearStart(line(13, 0, 6), boss, 22.5)).toBeNull();
    expect(rearStart({ ...line(10, 0, 6), y: 20.5 }, boss, 22.5)).toBeNull();
    expect(rearStart(line(7, 0, 6), boss, 22.5)).toBeNull();
  });
});
