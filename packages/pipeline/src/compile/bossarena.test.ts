/** A side arena with a boss places its boss once (round C #229). */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { tidyLeftovers } from "../stages/leftovers";
import { oneBossPerArena } from "./bossarena";

const kitchen = (): GameSpec => {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-16/data/kitchen-titans/bundle.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
};
const bossSpawns = (spec: GameSpec, region: string, boss: string) =>
  (buildWorld(spec, spec.meta.seed).areas[region]?.spawns ?? []).filter((sp) => sp.kind === "boss" && sp.ref === boss).length;

describe("one boss per side arena", () => {
  it("the stored game places the Grand Souffle twice: in its gauntlet room and in its boss room", () => {
    expect(bossSpawns(kitchen(), "the_grand_oven", "grand_souffle")).toBe(2);
  });

  it("with the gauntlet before the boss left out, the boss is placed once", () => {
    const spec = kitchen();
    const notes: string[] = [];
    oneBossPerArena(spec.regions, (m) => notes.push(m));
    expect(spec.regions.find((r) => r.id === "the_grand_oven")!.beats.map((b) => b.beat)).not.toContain("gauntlet");
    expect(notes.join(" ")).toContain("left out gauntlet");
    expect(bossSpawns(parseSpec(spec), "the_grand_oven", "grand_souffle")).toBe(1);
    // Waves before a boss are the arena's own first fight and stay.
    expect(spec.regions.find((r) => r.id === "the_pantry_pit")!.beats.map((b) => b.beat)).toContain("waves");
    expect(bossSpawns(parseSpec(spec), "the_pantry_pit", "dough_golem")).toBe(1);
  });

  it("the ladder's tidy applies it after a cut", () => {
    const out = tidyLeftovers(kitchen());
    expect(out.spec.regions.find((r) => r.id === "the_grand_oven")!.beats.map((b) => b.beat)).not.toContain("gauntlet");
  });

  it("no fixture has the shape", () => {
    for (const [name, s] of Object.entries(FIXTURES)) {
      const copy = structuredClone(s);
      const notes: string[] = [];
      oneBossPerArena(copy.regions, (m) => notes.push(m));
      expect(notes, name).toEqual([]);
    }
  });
});
