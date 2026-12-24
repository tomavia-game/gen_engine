import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import type { Run, Sections } from "../stages/context";
import { creatorChanges } from "../stages/changes";
import { bossFix, summonFix } from "../stages/fixes";
import { build } from "../stages/repair";
import { limits, getText } from "./keys";
import { refreshText } from "./stale";

const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const round = read("../../smoke-results/round-f/science_fiction_horror_on_a_dead_space_station_i.json") as { sections: Sections; axes: Run["axes"]; spec: GameSpec };
const hollow = (): GameSpec => build({ seed: round.spec.meta.seed, axes: round.axes }, { ...structuredClone(round.sections), text: null }).spec;
const texts = (s: GameSpec) => [...limits(s).keys()].filter((p) => !p.startsWith("brief.")).map((p) => getText(s, p) ?? "").join("\n");
const heart = (s: GameSpec) => s.bosses.find((b) => b.id === "hive_heart")!;

describe("a shield or helpers the repair took out of a fight leave its text too (#72)", () => {
  it("Hollow Orbit: bark, banner, toast and Dr. Hale stop speaking of them", () => {
    const authored = hollow();
    expect(heart(authored).phases[1]!.attacks.map((a) => a.pattern)).toContain("shield_phase");
    const spec = summonFix(["hive_heart"]).apply(bossFix(["hive_heart"]).apply(authored).spec).spec;
    expect(texts(spec)).toMatch(/The Hive Heart is shielded/);
    refreshText(spec, authored);
    const all = texts(spec);
    expect(all).not.toMatch(/is shielded|I am shielded|break the shield|my Drifters|summon helpers|call minions/i);
    expect(heart(spec).phases[1]!.bark).toBe("Jump over the wall of shots at the gap.");
    expect(all).toMatch(/Find the Red Access Card in Hale's Office and go on/);
    const phase = spec.rules.find((r) => r.id === "hive_shield_rule")!;
    expect(phase.do.map((a) => a.do)).toEqual(["shake"]);
    expect(spec.rules.some((r) => r.do.length === 0)).toBe(false);
    expect(() => parseSpec(spec)).not.toThrow();
    const again = structuredClone(spec);
    refreshText(again, authored);
    expect(texts(again)).toBe(all);
    expect(creatorChanges(authored, spec).join("\n")).toMatch(/"Hive Heart" was made easier .*it no longer calls helpers and it no longer hides behind a shield/);
  });

  it("a fight that keeps its shield and helpers keeps every word", () => {
    const authored = hollow();
    const spec = structuredClone(authored);
    refreshText(spec, authored);
    expect(heart(spec).phases.map((p) => p.bark)).toEqual(heart(authored).phases.map((p) => p.bark));
    expect(spec.rules.length).toBe(authored.rules.length);
  });

  it("Fox Fold: the banner no longer announces the summon the repair removed", () => {
    const spec = parseSpec(read("../../../../docs/study/2026-12-16/data/paper-fox/bundle.json").spec);
    const authored = structuredClone(spec);
    const phase = authored.bosses[0]!.phases[1]!;
    phase.attacks.push({ ...phase.attacks[0]!, pattern: "summon", minion: "confetti_swarm" });
    expect(texts(spec)).toMatch(/summons Confetti/);
    refreshText(spec, authored);
    expect(texts(spec)).not.toMatch(/summons Confetti|Confetti, eat them/);
    expect(texts(spec)).toMatch(/Keep rolling/);
    expect(spec.bosses[0]!.phases[1]!.bark).toBe("My rings have gaps. Slip through the gaps!");
  });

  it("the player's own shield is not the boss's", () => {
    const authored = hollow();
    heart(authored).phases[1]!.bark = "Raise your shield when my shots come. Hold your shield up and wait.";
    const spec = summonFix(["hive_heart"]).apply(authored).spec;
    refreshText(spec, authored);
    expect(heart(spec).phases[1]!.bark).toBe(heart(authored).phases[1]!.bark);
  });
});
