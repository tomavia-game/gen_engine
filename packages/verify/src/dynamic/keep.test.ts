/**
 * A revision keeps what it did not touch (VerifyOptions.keep). The game: study game pumpkin-watch, whose live
 * revision re-balanced a boss nobody asked about (health x1.46 to x2.31). Its spec and stored balance are copied
 * from docs/study/2026-12-14/bundles/pumpkin-watch.json.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec, type VerifyOptions, type VerifyReport } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { verify } from "../pipeline";
import type { StageContext } from "../pipeline";
import { because, finishKeep, keepOf } from "./keep";

const raw = JSON.parse(readFileSync(new URL("./fixtures/study/pumpkin-watch.json", import.meta.url), "utf8")) as { spec: GameSpec; balance: Record<string, number> };
const STAG = "harvest_moon_stag";
// The human stage's outer wall-clock limit is lifted so the result does not depend on how loaded the machine is.
const HUMAN = { human: { budgetMs: 10_000_000 } } satisfies VerifyOptions;
const run = (keep?: VerifyOptions["keep"]) => verify(parseSpec(raw.spec), { ...HUMAN, ...(keep ? { keep } : {}) });

describe("a revision keeps the stored balance of what it did not touch", () => {
  it("nothing touched: the boss passes at its stored numbers, which come back exactly and are listed as kept", async () => {
    expect(raw.balance).toEqual({ [`${STAG}.hp`]: 1.46, [`${STAG}.damage`]: 1.05 });
    const { report } = await run({ balance: raw.balance });
    expect(report.balance[`${STAG}.hp`]).toBe(1.46);
    expect(report.balance[`${STAG}.damage`]).toBe(1.05);
    expect(report.kept).toEqual(expect.arrayContaining([`${STAG}.damage`, `${STAG}.hp`]));
    expect(report.retuned?.some((r) => r.key.startsWith(`${STAG}.`))).toBe(false);
    expect(report.human?.bosses.find((b) => b.ref === STAG)?.verdict).not.toBe("hard");
    expect(report.issues.some((i) => i.code === "human.kept" && i.path === "bosses[0]")).toBe(true);
  }, 120_000);

  it("the boss in touched: steered afresh from 1 and listed as re-tuned with a sentence", async () => {
    const { report } = await run({ balance: raw.balance, touched: [STAG] });
    const hp = report.retuned?.find((r) => r.key === `${STAG}.hp`);
    expect(hp, JSON.stringify(report.retuned)).toBeDefined();
    expect(hp!.before).toBe(1.46);
    expect(hp!.after).toBe(report.balance[`${STAG}.hp`] ?? 1);
    expect(hp!.why).toMatch(/^The edit changed .+, so it was tuned again from the start\.$/);
    expect(report.kept).not.toContain(`${STAG}.hp`);
  }, 120_000);

  it("a stored balance too hard for the game: re-tuned from the stored numbers, with the reason", async () => {
    const hard: Record<string, number> = { [`${STAG}.hp`]: 4, [`${STAG}.damage`]: 4 };
    const { report } = await run({ balance: hard });
    const name = raw.spec.bosses[0]!.name;
    // Steering starts at the stored numbers and moves what the fight needs (here at least the damage); each key it
    // moved is listed with the reason, and nothing it moved went up.
    const mine = report.retuned?.filter((x) => x.key.startsWith(`${STAG}.`)) ?? [];
    expect(mine.length, JSON.stringify(report.retuned)).toBeGreaterThan(0);
    for (const r of mine) {
      expect(r.before).toBe(4);
      expect(r.after).toBeLessThan(4);
      expect(r.why).toContain(name);
      expect(r.why).toMatch(/at the stored numbers\.$/);
    }
    for (const k of report.kept ?? []) expect(report.balance[k]).toBe(hard[k]);
  }, 120_000);

  it("without the option the report has neither field", async () => {
    const { report } = await verify(structuredClone(FIXTURES.top_lanternfox!), HUMAN);
    expect(report.playtests.length).toBeGreaterThan(0);
    expect("kept" in report).toBe(false);
    expect("retuned" in report).toBe(false);
  }, 120_000);
});

describe("finishKeep", () => {
  const spec = structuredClone(FIXTURES.top_lanternfox!);
  const ctxOf = (keep: VerifyOptions["keep"]) => ({ input: spec, spec, options: { keep }, report: {} as VerifyReport, ran: [] }) as StageContext;

  it("a touched region starts its enemies and its boss from 1; keys come back sorted with plain sentences", () => {
    const region = spec.regions.find((r) => r.enemies.length > 0 && r.boss)!;
    const enemy = region.enemies[0]!.enemy;
    const other = spec.enemies.find((e) => !region.enemies.some((x) => x.enemy === e.id))?.id ?? "nobody";
    const stored = { [`${enemy}.damage`]: 0.8, [`${region.boss}.hp`]: 1.5, [`${other}.damage`]: 0.9, "enemy.hp": 1.1 };
    const ctx = ctxOf({ balance: stored, touched: [region.id] });
    const k = keepOf(ctx)!;
    expect(k.start).toEqual({ [`${other}.damage`]: 0.9, "enemy.hp": 1.1 });
    because(k, [`${other}.damage`], "the playtest bot fell 2 times in Somewhere at the stored numbers");
    const report = { balance: { [`${other}.damage`]: 0.6, "enemy.hp": 1.1, [`${enemy}.damage`]: 0.8 } } as unknown as VerifyReport;
    finishKeep(ctx, report);
    expect(report.kept).toEqual([`${enemy}.damage`, "enemy.hp"].sort());
    expect(report.retuned).toEqual([
      { key: `${other}.damage`, before: 0.9, after: 0.6, why: "The playtest bot fell 2 times in Somewhere at the stored numbers." },
      { key: `${region.boss}.hp`, before: 1.5, after: 1, why: `The edit changed ${spec.bosses.find((b) => b.id === region.boss)!.name}, so it was tuned again from the start.` },
    ].sort((a, b) => (a.key < b.key ? -1 : 1)));
  });

  it("does nothing without the option", () => {
    const report = { balance: { a: 2 } } as unknown as VerifyReport;
    finishKeep(ctxOf(undefined), report);
    expect("kept" in report).toBe(false);
    expect(keepOf(ctxOf(undefined))).toBeUndefined();
  });
});
