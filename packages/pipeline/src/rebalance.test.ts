import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GameBundle, GameSpec } from "@gen/spec";
import { atCurrentSim, neverHarder, rebalanceBundle, reverify, sameHuman, SIM_CHANGES, simChangesOf } from "./rebalance";
import { SIM_BOSS_ROOM, SIM_SWITCH_STAYS, SIM_VERSION } from "@gen/spec";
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
    expect(out.simChanged).toEqual(simChangesOf(2));
    expect(out.notes[0]).toContain(`Now plays by simulation version ${SIM_VERSION} (was 1)`);
    // neverHarder: per key, no number above the published one (an absent key is x1).
    for (const [k, v] of Object.entries(out.bundle!.balance)) if (!k.startsWith("bias.")) expect(v, k).toBeLessThanOrEqual(before.balance[k] ?? 1);
    // The stored bundle is not touched.
    expect(before.spec.meta.sim).toBeUndefined();
  }, 300_000);

  it("tells a game only the changes it can notice: the vehicle rules of version 3 go to games with vehicles", () => {
    // Bit Bounce has a boss and no vehicles: the boss line only.
    expect(simChangesOf(2)).toHaveLength(1);
    expect(atCurrentSim(shipped().spec).lines).toEqual(simChangesOf(2));
    const city = FIXTURES.open_saltmarrow!;
    expect(city.meta.sim).toBeUndefined();
    const cityLines = atCurrentSim(city).lines;
    expect(cityLines[0]).toBe(simChangesOf(2)[0]);
    expect(cityLines.some((l) => l.includes("faster than running"))).toBe(true);
    expect(cityLines.some((l) => l.includes("losing the law"))).toBe(true);
    expect(cityLines.some((l) => l.includes("defend step"))).toBe(false);
    // From version 2 only what version 3 added.
    expect(atCurrentSim({ ...city, meta: { ...city.meta, sim: 2 } }).lines).toEqual(cityLines.slice(1));
  });

  it("tells only a side-view game whose boss lives in a hub or a climb about the boss's room (SIM_BOSS_ROOM)", () => {
    const spec = structuredClone(shipped().spec);
    const home = spec.regions.find((r) => r.boss)!;
    const lines = (layout: string) => {
      home.layout = layout as typeof home.layout;
      return atCurrentSim({ ...spec, meta: { ...spec.meta, sim: 3 } }).lines;
    };
    const [line] = SIM_CHANGES.filter((c) => c.line.startsWith("A boss with a room of its own")).map((c) => c.line);
    expect(simChangesOf(SIM_BOSS_ROOM)).toContain(line);
    expect(lines("side_hub")).toEqual([line, SIM_CHANGES.find((c) => c.v === SIM_SWITCH_STAYS && c.line.startsWith("A switch that opened"))!.line]);
    expect(lines("side_linear")).toEqual([]);
  });

  it("tells a regional game with a switched door, or a step that hunts foes, about its version 4 rule, and an open world about neither", () => {
    const stays = "A switch that opened a door stays on", hunts = "A step that asks you to defeat more of a foe";
    const told = (spec: GameSpec) => atCurrentSim({ ...spec, meta: { ...spec.meta, sim: 3 } }).lines.join("\n");
    const spec = structuredClone(shipped().spec);
    spec.quests[0]!.stages[0]!.objective = { type: "defeat", ref: spec.enemies[0]!.id, to: "", n: 1 };
    expect(told(spec)).toContain(hunts);
    for (const s of Object.values(FIXTURES)) if (s!.open) {
      expect(told(s!)).not.toContain(stays);
      expect(told(s!)).not.toContain(hunts);
    }
    expect(simChangesOf(4).filter((l) => l.startsWith(stays) || l.startsWith(hunts))).toHaveLength(2);
  });

  it("tells only a game with a gated pickup about it (SIM_PICKUP_GATE)", () => {
    const spec = structuredClone(shipped().spec);
    const lines = () => atCurrentSim({ ...spec, meta: { ...spec.meta, sim: 3 } }).lines.filter((l) => l.includes("stays where it lies"));
    expect(lines()).toEqual([]);
    spec.objects.push({ id: "locked_item", type: "pickup", name: "Locked Item", region: spec.regions[0]!.id, at: "", gate: { kind: "ability", ref: "dash", n: 1 }, item: spec.items[0]!.id, flag: "", text: "", hidden: false });
    expect(lines()).toHaveLength(1);
  });

  it("every line fits the republish report, which keeps four lines of 200 characters", () => {
    for (const c of SIM_CHANGES) expect(c.line.length, c.line).toBeLessThanOrEqual(200);
    for (const spec of Object.values(FIXTURES)) expect(atCurrentSim(spec!).lines.length).toBeLessThanOrEqual(4);
  });

  it("moves a game that is behind even when no line is true for it", () => {
    // A regional game at version 2 without a defend step: version 3 tells its players nothing, and it is still moved.
    const spec = { ...shipped().spec, meta: { ...shipped().spec.meta, sim: 2 } };
    const moved = atCurrentSim(spec);
    expect(moved.lines).toEqual([]);
    expect(moved.spec).not.toBe(spec);
    expect(moved.spec.meta.sim).toBe(SIM_VERSION);
  });

  it("a game already at the current version, or a reverify without the option, keeps its version", () => {
    const spec = shipped().spec;
    expect(atCurrentSim(spec).spec.meta.sim).toBe(SIM_VERSION);
    const current = { ...spec, meta: { ...spec.meta, sim: SIM_VERSION } };
    expect(atCurrentSim(current)).toEqual({ spec: current, lines: [] });
  });
});

describe("an enemy the fresh balance no longer eases (#301)", () => {
  it("keeps the published, softer number on a republish", async () => {
    expect(neverHarder({}, { "night_guard.damage": 0.35 }, shipped().spec)).toEqual({ balance: { "night_guard.damage": 0.35 }, kept: ["night_guard.damage"] });
    const stored = JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/data/pharaoh-tiles/bundle.json", import.meta.url), "utf8")) as GameBundle;
    const out = await rebalanceBundle(stored);
    expect(out.report.balance["jackal_statue.damage"] ?? 1).toBeGreaterThanOrEqual(1);
    expect(out.bundle.balance["jackal_statue.damage"]).toBe(0.35);
    expect(out.kept).toEqual(["jackal_statue.damage"]);
  }, 300_000);
});

describe("the hazard factor on a republish (#301)", () => {
  it("keeps the lower of the published and the fresh number", () => {
    const spec = shipped().spec;
    expect(neverHarder({}, { "hazard.damage": 0.5 }, spec)).toEqual({ balance: { "hazard.damage": 0.5 }, kept: ["hazard.damage"] });
    expect(neverHarder({ "hazard.damage": 0.67 }, { "hazard.damage": 0.5 }, spec).balance).toEqual({ "hazard.damage": 0.5 });
    expect(neverHarder({ "hazard.damage": 0.5 }, { "hazard.damage": 0.67 }, spec)).toEqual({ balance: { "hazard.damage": 0.5 }, kept: [] });
  });

  it("is still there after a whole re-balance that measured no fall on hazards", async () => {
    const before = shipped();
    const out = await rebalanceBundle({ ...before, spec: { ...before.spec, meta: { ...before.spec.meta, sim: SIM_VERSION } }, balance: { ...before.balance, "hazard.damage": 0.5 } });
    expect(out.report.balance["hazard.damage"]).toBeUndefined();
    expect(out.bundle.balance["hazard.damage"]).toBe(0.5);
    expect(out.kept).toContain("hazard.damage");
  }, 120_000);

  it("is told only to a game whose hazards are softer", () => {
    const spec = shipped().spec;
    const said = (balance?: Record<string, number>) => atCurrentSim(spec, balance).lines.filter((l) => l.startsWith("Spikes, pits and traps"));
    expect(said()).toEqual([]);
    expect(said({ "hazard.damage": 1 })).toEqual([]);
    expect(said({ "hazard.damage": 0.5 })).toHaveLength(1);
  });
});
