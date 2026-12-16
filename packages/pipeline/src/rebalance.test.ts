import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameBundle, GameSpec } from "@gen/spec";
import { atCurrentSim, rebalanceBundle, reverify, sameHuman, SIM_CHANGES } from "./rebalance";
import { SIM_VERSION } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";

// The Bit Bounce bundle as it shipped (game z3kzksdssb3vbgi4 v1), without its assets.
const raw = JSON.parse(readFileSync(new URL("../../verify/src/dynamic/human/fixtures/bitbounce.v1.json", import.meta.url), "utf8")) as { spec: GameSpec; balance: Record<string, number> };
const ASSETS = { base: "https://cdn.example/lib", slots: { "player.idle": "x" }, assets: [] } as unknown as GameBundle["assets"];
const shipped = (): GameBundle => ({ spec: raw.spec, assets: ASSETS, balance: raw.balance });

describe("rebalanceBundle", () => {
  it("re-balances Bit Bounce for the standard profile: same spec and assets, no boss multipliers, a passing human record", async () => {
    const before = shipped();
    const specBytes = JSON.stringify(before.spec);
    const out = await rebalanceBundle(before);
    expect(out.changed).toBe(true);
    expect(JSON.stringify(out.bundle.spec)).toBe(specBytes);
    expect(out.bundle.assets).toBe(ASSETS);
    expect(out.bundle.balance["metastable.hp"]).toBeUndefined();
    // R1: the published damage x0.5 is easier than the fresh x1, so it is kept (never ship harder than published).
    expect(out.bundle.balance["metastable.damage"]).toBe(0.5);
    expect(out.kept).toContain("metastable.damage");
    expect(out.bundle.human?.difficulty).toBe("standard");
    expect(out.bundle.human?.bosses.every((b) => b.verdict !== "hard")).toBe(true);
    // The input is not touched.
    expect(before.balance["metastable.hp"]).toBe(3.76);

    // Verified again, nothing changes: the second call reports no change.
    const again = await rebalanceBundle(out.bundle);
    expect(again.changed).toBe(false);
    expect(sameHuman(again.bundle.human, out.bundle.human)).toBe(true);
  }, 120_000);

  it("a difficulty override sets spec.meta.difficulty and measures with that profile", async () => {
    const out = await rebalanceBundle(shipped(), { difficulty: "relaxed" });
    expect(out.bundle.spec.meta.difficulty).toBe("relaxed");
    expect(out.bundle.human?.profile).toBe("newcomer");
    expect(out.changed).toBe(true);
    expect(raw.spec.meta.difficulty).toBe("standard");
  }, 120_000);

  it("reverify: ok with the new bundle, the profile's line and the boss's multipliers before and after; creator bias kept", async () => {
    const out = await reverify({ ...shipped(), balance: { ...raw.balance, "bias.metastable.hp": 0.9 } }, {});
    expect(out.ok).toBe(true);
    // A stored game without a simulation version keeps none: reverify never raises it (compile/sim.ts).
    expect(raw.spec.meta.sim).toBeUndefined();
    expect(out.bundle!.spec.meta.sim).toBeUndefined();
    // The fresh numbers carry no health multiplier; the creator's x0.9 goes back on them (rebalance.ts withCreatorBias).
    expect(out.bundle!.balance["metastable.hp"]).toBe(0.9);
    expect(out.bundle!.balance["bias.metastable.hp"]).toBe(0.9);
    expect(out.bundle!.assets).toBe(ASSETS);
    expect(out.notes[0]).toMatch(/^Playtested for a balanced game/);
    expect(out.notes).toContain("metastable: before hp x3.76, damage x0.5, creator hp x0.9, after damage x0.5, hp x0.9, creator hp x0.9 (average player: ok, usually won at try 1)");
  }, 120_000);

});

describe("reverify at the current simulation version (named games only)", () => {
  it("sets meta.sim to the current version, says what a player notices, and never ships a number above the published one", async () => {
    const before = shipped();
    expect(before.spec.meta.sim).toBeUndefined();
    const out = await reverify(before, {}, undefined, { sim: "current" });
    expect(out.ok, out.notes.join(" | ")).toBe(true);
    expect(out.bundle!.spec.meta.sim).toBe(SIM_VERSION);
    expect(out.simChanged).toEqual([SIM_CHANGES[2]]);
    expect(out.notes[0]).toContain(`Now plays by simulation version ${SIM_VERSION} (was 1)`);
    // neverHarder: per key, no number above the published one (an absent key is x1).
    for (const [k, v] of Object.entries(out.bundle!.balance)) if (!k.startsWith("bias.")) expect(v, k).toBeLessThanOrEqual(before.balance[k] ?? 1);
    // The stored bundle is not touched.
    expect(before.spec.meta.sim).toBeUndefined();
  }, 300_000);

  it("tells a game only the changes it can notice: the vehicle rules of version 3 go to games with vehicles", () => {
    // Bit Bounce has no vehicles: the boss line only.
    expect(atCurrentSim(shipped().spec).lines).toEqual([SIM_CHANGES[2]]);
    const city = FIXTURES.open_saltmarrow!;
    expect(city.meta.sim).toBeUndefined();
    expect(atCurrentSim(city).lines).toEqual([SIM_CHANGES[2], SIM_CHANGES[3]]);
    // From version 2 only what version 3 added.
    expect(atCurrentSim({ ...city, meta: { ...city.meta, sim: 2 } }).lines).toEqual([SIM_CHANGES[3]]);
  });

  it("a game already at the current version, or a reverify without the option, keeps its version", () => {
    const spec = shipped().spec;
    expect(atCurrentSim(spec).spec.meta.sim).toBe(SIM_VERSION);
    const current = { ...spec, meta: { ...spec.meta, sim: SIM_VERSION } };
    expect(atCurrentSim(current)).toEqual({ spec: current, lines: [] });
  });
});
