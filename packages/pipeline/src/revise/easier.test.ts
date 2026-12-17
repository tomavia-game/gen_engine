/**
 * "Make the Hornet Queen a little easier." on Sting Operation (round D, 17 Dec 2026, GitHub #271): a tough game
 * published eight minutes earlier ended "The new version could not be finished by our playtest: it could not reach
 * the end". The edit weakened the boss's attacks; verification then replayed her stage from where it begins, against
 * her at full health (the build had eased her to x0.4) with a flat 150 s cap, and the replay ran a few seconds over.
 * The stored bundle, the real verification, a fake reader.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameBundle } from "@gen/spec";
import { runVerify } from "../adapters/verify";
import { applyBalanceOps } from "./balance";
import { runRevisionDetailed } from "./run";
import { reviseSetup, triageOut } from "./testkit";

const bundle = JSON.parse(readFileSync(path.join(__dirname, "../../../../docs/study/2026-12-17/data/hive-wardens/bundle.json"), "utf8")) as GameBundle;
const stored = parseSpec(bundle.spec);
const EASIER = [{ target: "boss", ref: "hornet_queen", direction: "easier", amount: "a_little", aspect: "" }];

describe("an easier boss on a game that was just proved", () => {
  it("the stored game holds the conditions: tough, simulation version 3, the boss eased by the build", () => {
    expect(stored.meta.difficulty).toBe("tough");
    expect(stored.meta.sim).toBe(3);
    expect(bundle.balance!["hornet_queen.hp"]).toBeLessThan(1);
  });

  it("the game with her attacks weakened verifies with nothing blocking, tuned afresh and from the published numbers", async () => {
    const eased = applyBalanceOps(stored, EASIER as never).spec;
    expect(JSON.stringify(eased.bosses)).not.toBe(JSON.stringify(stored.bosses));
    for (const keep of [undefined, { balance: bundle.balance ?? {}, touched: [] }]) {
      const r = await runVerify(structuredClone(eased), keep ? { keep } : {});
      expect(r.report.issues.filter((i) => i.severity === "error").map((i) => `${i.code} ${i.path}`)).toEqual([]);
    }
  }, 600_000);

  it("the request is published, and no number of hers is above the published one", async () => {
    const s = reviseSetup(stored, "Make the Hornet Queen a little easier.", triageOut({ areas: ["balance"], balance: EASIER as never }), {}, { balance: bundle.balance ?? {} });
    const r = await runRevisionDetailed(s.input, s.h.host, { models: s.models, meter: s.meter, clock: s.clock, storedFails: async () => false });
    expect(r.output.reason).toBeUndefined();
    expect(r.output.outcome).toBe("published");
    const now = r.output.bundle!.balance ?? {};
    for (const k of ["hornet_queen.hp", "hornet_queen.damage"]) expect(now[k] ?? 1).toBeLessThanOrEqual(bundle.balance![k] ?? 1);
    expect(r.output.changes.join("\n")).toMatch(/Hornet Queen/);
  }, 600_000);
});
