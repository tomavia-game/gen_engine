import { describe, expect, it } from "vitest";
import { FEEL_MODEL_IDS, FeelSpec, resolveFeel, type FeelModel } from "@gen/spec";
import { FEEL_PICK, FEEL_WORDS, chooseFeel, feelScores, type FeelSignals } from "./feel";
import { PROTECTED_NAMES } from "./names";
import { HANDLING_AUTO, ONBOARDING_AXES, designSheet, type AxisId } from "./onboarding";

const choiceOf = (over: Partial<Record<AxisId, string>>) =>
  ({ ...Object.fromEntries(ONBOARDING_AXES.map((a) => [a.id, a.fallback])), ...over }) as Record<AxisId, string>;

const base: FeelSignals = { family: "city", text: "", arms: "", guns: 2, melee: 1, long: 0, auto: 0, mounts: false, roofs: 0, needs: false, stealth: false, sprint: true, seed: 1 };
const sig = (over: Partial<FeelSignals>): FeelSignals => ({ ...base, ...over });

const CASES: [string, FeelSignals, FeelModel][] = [
  ["a western", sig({ text: "Dust and Iron. A sheriff rides the frontier after an outlaw posse.", arms: "revolver repeater rifle", long: 1, mounts: true }), "gunslinger"],
  ["a horror survival", sig({ family: "survival", text: "The fog rots the village. Dread in every crypt, the undead walk at night.", guns: 0, melee: 2, needs: true, sprint: false }), "heavy"],
  ["a parkour courier city", sig({ text: "A rooftop runner carries parcels. Parkour across the skyline, vault the gaps, keep your momentum.", guns: 1, roofs: 3 }), "momentum"],
  ["a military stealth city", sig({ text: "A covert operative infiltrates the checkpoint. Tactical, silent, precise.", arms: "sniper rifle carbine", guns: 3, long: 2, stealth: true }), "tactical"],
  ["a loud arcade city", sig({ text: "Neon mayhem. A wild rampage of explosive stunts and chaos.", arms: "smg minigun", guns: 4, auto: 2 }), "arcade"],
  ["a sword adventure", sig({ family: "core", text: "A knight with a blade duels warriors. Sword and hammer, a brawl in every hall.", guns: 0, melee: 3 }), "brawler"],
  ["a cozy farm", sig({ family: "survival", text: "A cozy homestead. Gather, craft and farm a quiet garden, fish by the village.", guns: 0, melee: 1, needs: true, sprint: false }), "steady"],
];

describe("choosing a handling model from a game's content", () => {
  it.each(CASES)("%s", (_name, s, want) => {
    for (let seed = 1; seed <= 12; seed++) expect(chooseFeel({ ...s, seed }).model).toBe(want);
  });

  it("gives the same answer for the same game", () => {
    for (const [, s] of CASES) expect(chooseFeel(s)).toEqual(chooseFeel({ ...s }));
  });

  it("writes a valid field with tiers inside the proven range", () => {
    for (const [, s] of CASES) {
      const f = chooseFeel(s);
      expect(FeelSpec.safeParse(f).success).toBe(true);
      expect(() => resolveFeel(f)).not.toThrow();
      for (const t of [f.weight, f.kick]) if (t !== undefined) expect(t >= FEEL_PICK.tierMin && t <= FEEL_PICK.tierMax).toBe(true);
    }
  });

  it("spreads games of one genre with no telling words over several models", () => {
    for (const family of ["city", "survival", "core", "both"] as const) {
      const seen = new Map<FeelModel, number>();
      const N = 60;
      for (let i = 0; i < N; i++) {
        const m = chooseFeel(sig({ family, text: `Game number ${i} of the harbour`, seed: 100 + i * 7, guns: family === "city" ? 2 : 1 })).model;
        seen.set(m, (seen.get(m) ?? 0) + 1);
      }
      expect(seen.size, family).toBeGreaterThanOrEqual(3);
      expect(Math.max(...seen.values()), family).toBeLessThan(N * 0.6);
    }
  });

  it("never gives a game without guns a model built around them", () => {
    for (let i = 0; i < 80; i++) {
      const f = chooseFeel(sig({ family: i % 2 ? "core" : "survival", text: `outlaw sheriff tactical sniper frontier ${i}`, guns: 0, melee: 2, seed: i }));
      expect(["gunslinger", "tactical"]).not.toContain(f.model);
    }
  });

  it("takes the creator's choice over its own", () => {
    for (const m of FEEL_MODEL_IDS) {
      for (const [, s] of CASES) expect(chooseFeel({ ...s, ask: m }).model).toBe(m);
    }
  });

  it("can reach every model", () => {
    const seen = new Set(CASES.map(([, s]) => chooseFeel(s).model));
    expect([...seen].sort()).toEqual([...FEEL_MODEL_IDS].sort());
  });

  it("lets a strong second reading take the camera or the impact, and nothing else", () => {
    const s = sig({ text: "A covert operative in a haunted asylum. Tactical, silent, precise. Dread and fog, grim and eerie rot.", arms: "sniper rifle carbine", guns: 3, long: 1, stealth: false });
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const f = chooseFeel({ ...s, seed });
      expect(f.move).toBeUndefined();
      expect(f.weapons).toBeUndefined();
      if (f.camera) seen.add(`camera:${f.camera}`);
      if (f.impact) seen.add(`impact:${f.impact}`);
      expect((f.camera ? 1 : 0) + (f.impact ? 1 : 0)).toBe(1);
    }
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it("reads a heavier body and a harder kick from the game's words", () => {
    expect(chooseFeel(sig({ text: "A hulking brute in heavy armour" })).weight).toBe(4);
    expect(chooseFeel(sig({ text: "A nimble fox thief" })).weight).toBe(2);
    expect(chooseFeel(sig({ arms: "sawn shotgun, hand cannon" })).kick).toBe(4);
    expect(chooseFeel(sig({ arms: "dart pistol, silenced pistol" })).kick).toBe(2);
    expect(chooseFeel(sig({ arms: "shotgun", guns: 0, family: "core" })).kick).toBeUndefined();
    expect(chooseFeel(sig({})).weight).toBeUndefined();
  });

  it("scores from priors and signals only, so a model nothing points at stays behind", () => {
    const s = feelScores(sig({ text: "Dust and Iron. A sheriff rides the frontier after an outlaw posse.", mounts: true }));
    expect(s.gunslinger).toBeGreaterThan(s.arcade + FEEL_PICK.margin);
  });

  it("uses no name of an existing game as a signal word", () => {
    const words = Object.values(FEEL_WORDS).map((r) => r.source.toLowerCase()).join(" ");
    for (const name of PROTECTED_NAMES) expect(words.includes(name.toLowerCase()), name).toBe(false);
  });

  it("is offered on the design sheet of an open world, with choosing for the creator as the default", () => {
    const sheet = designSheet({ known: { genre: "city_sandbox", structure: "open_world" }, choice: choiceOf({ genre: "city_sandbox", structure: "open_world", view: "top" }) });
    const q = sheet.find((x) => x.id === "handling")!;
    expect(q).toMatchObject({ kind: "one", group: "Play", advanced: true, default: HANDLING_AUTO });
    expect(q.options.map((o) => o.id)).toEqual([HANDLING_AUTO, ...FEEL_MODEL_IDS]);
    for (const o of q.options) expect(o.hint).toBeTruthy();
    const side = designSheet({ known: { genre: "precision_platformer" }, choice: choiceOf({ genre: "precision_platformer", view: "side" }) });
    expect(side.some((x) => x.id === "handling")).toBe(false);
  });
});
