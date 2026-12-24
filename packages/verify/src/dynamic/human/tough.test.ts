import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HUMAN_ADDS, HUMAN_PASS, HUMAN_STEER, parseSpec, type Difficulty, type VerifyReport } from "@gen/spec";
import { verify } from "../../pipeline";
import { checkBossFight } from "./check";

const raw = JSON.parse(readFileSync(new URL("./fixtures/clockwork-mouse.a.json", import.meta.url), "utf8")) as { spec: unknown; balance: Record<string, number> };
const REF = "brass_owl";
const pass = HUMAN_PASS.tough;

const made = new Map<Difficulty, Promise<VerifyReport>>();
function at(d: Difficulty): Promise<VerifyReport> {
  if (!made.has(d)) {
    const spec = parseSpec(raw.spec);
    spec.meta.difficulty = d;
    made.set(d, verify(spec).then((r) => r.report));
  }
  return made.get(d)!;
}

describe("a game made as tough (Tick Tock Climb, study round A)", () => {
  it("was shipped with its boss's damage cut to an eighth", () => {
    expect(parseSpec(raw.spec).meta.difficulty).toBe("tough");
    expect(raw.balance[`${REF}.damage`]).toBeLessThan(0.2);
  });

  it("as shipped, is measured with the practised profile, the tough game's own player", () => {
    const old = checkBossFight(parseSpec(raw.spec), REF, raw.balance);
    expect(old.measured).toBe(true);
    expect(old.profile).toBe("practised");
    expect(old.result!.verdict).not.toBe("hard");
  }, 120_000);

  it("verified again as tough, is not passed off as a tough fight quietly: inside the tough window, or a floor finding says what decides it", async () => {
    const report = await at("tough");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(report.human!.profile).toBe("practised");
    expect(boss.addsShare).toBeGreaterThan(0);
    expect(report.balance[`${REF}.damage`] ?? 1).toBeGreaterThan(raw.balance[`${REF}.damage`]!);
    const floor = report.issues.find((i) => i.code === "human.boss_floor" || i.code === "human.boss_floor_hard");
    if (floor) expect(floor.hint).toMatch(/summon/);
    else {
      expect(boss.verdict).toBe("ok");
      expect(boss.wonShare).toBeGreaterThanOrEqual(pass.winShare);
      expect(boss.firstTryShare).toBeLessThanOrEqual(pass.firstTry[1]);
    }
  }, 400_000);
});

describe("a boss whose summons do much of the damage (Tick Tock Climb, study issue #52)", () => {
  for (const d of ["relaxed", "standard"] as const) {
    it(`at ${d}, says "multipliers cannot ease it" only with the owl's own health and damage at their floors, and never "too hard" short of them`, async () => {
      const report = await at(d);
      const boss = report.human!.bosses.find((b) => b.ref === REF)!;
      const floorHard = report.issues.find((i) => i.code === "human.boss_floor_hard");
      if (floorHard) {
        expect(floorHard.severity).toBe("error");
        expect(report.balance[`${REF}.hp`]).toBe(HUMAN_STEER.hp[0]);
        expect(report.balance[`${REF}.damage`]).toBe(HUMAN_STEER.damage[0]);
      }
      if (boss.verdict === "hard") expect(floorHard).toBeDefined();
      expect(report.issues.some((i) => i.code === "human.boss_hard")).toBe(false);
    }, 400_000);
  }

  it("softens the summons through the boss's own key where they deal much of the damage", async () => {
    const report = await at("standard");
    const boss = report.human!.bosses.find((b) => b.ref === REF)!;
    expect(report.balance["owlet.damage"]).toBeUndefined();
    if ((boss.addsShare ?? 0) >= HUMAN_ADDS.share) expect(report.balance[`${REF}.minions`]).toBeLessThan(1);
  }, 400_000);
});
