import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GameSpec } from "@gen/spec";
import { animalsIn, creatureIs, evaluateItem, promisedAnimals, staticCheck } from "@gen/verify";
import { axesFromChoice, type Axes, type AxisChoice } from "../authoring/axes";
import { fleshPlan, fleshSystems, wildSchema } from "../authoring/flesh";
import { fleshMissionsText } from "../prompts/flesh";
import { compile, type Authoring } from "../compile/compile";
import { decompile } from "../compile/decompile";
import { animalsLine, animalsNotice, askedAnimals, withAnimalPromise } from "./animals";

const ROOT = path.resolve(__dirname, "../../../..");
const read = (f: string) => JSON.parse(readFileSync(path.join(ROOT, f), "utf8"));
const record = read("packages/pipeline/smoke-results/round-f/a_peaceful_open_world_on_an_african_savanna_with.json") as { prompt: string; axes: { choice: AxisChoice }; sections: Record<string, never> };
const shipped = () => GameSpec.parse((read("docs/study/2026-12-23/bundles/savanna-lens.json") as { spec: unknown }).spec);
const ASKED = ["Lion", "Elephant", "Giraffe", "Bird", "White Rhino"];

function rebuilt(over: Partial<Axes> = {}, promise = ASKED) {
  const s = structuredClone(record.sections) as unknown as Omit<Authoring, "axes" | "seed">;
  const axes = { ...axesFromChoice({ ...record.axes.choice, genre: "open_adventure" }, {}), features: ["animals", "bystanders", "secrets"], animals: promise, ...over } as Axes;
  return compile({ ...s, seed: 1, axes, brief: withAnimalPromise(s.brief as { checklist?: unknown[] }, promise) } as unknown as Authoring);
}

describe("the animals a prompt names (#338)", () => {
  it("reads the animals the player goes to see, and none that fight, are played or are a manner of speaking", () => {
    expect(askedAnimals(record.prompt)).toEqual(ASKED);
    expect(askedAnimals("An open world forest where I watch owls and sketch wolves.")).toEqual(["Owl", "Wolf"]);
    for (const p of ["An open world where wolves attack the village", "You are a fox courier in an open world city", "An open world hunt for a bear", "A wildlife park with no lions"]) expect(askedAnimals(p), p).toEqual([]);
  });

  it("the shipped game breaks the promise: it holds none of them", () => {
    const spec = shipped();
    const brief = withAnimalPromise(spec.brief, askedAnimals(record.prompt)) as typeof spec.brief;
    spec.brief = { ...brief, checklist: brief.checklist.map((c, i) => ({ ...c, id: c.id ?? `c_${i}` })) };
    const r = evaluateItem(spec, promisedAnimals(spec)!);
    expect(r.pass).toBe(false);
    expect(r.note).toContain("Lion, Elephant, Giraffe, Bird, White Rhino");
    expect(animalsLine(spec)[0]).toBe("You asked for lions, elephants, giraffes, birds and white rhinos. The game has no lions, elephants, giraffes, birds or white rhinos to see.");
  });

  it("the same sections compile into a world where each lives, in the district the missions send the player to", () => {
    const { spec, repairs } = rebuilt();
    expect(evaluateItem(spec, promisedAnimals(spec)!), repairs.filter((r) => r.startsWith("animals")).join("\n")).toMatchObject({ pass: true });
    expect(animalsLine(spec)).toEqual([]);
    const of = (n: string) => spec.creatures!.find((c) => creatureIs(c, animalsIn(n)[0]!.species))!;
    const home = (lm: string) => spec.regions.find((r) => r.landmarks.some((l) => l.id === lm))!.id;
    expect(of("Lion").regions).toContain(home("lion_rock"));
    expect(of("Giraffe").regions).toContain(home("tall_grove"));
    expect(of("Elephant").regions).toContain(home("elephant_pool"));
    for (const c of spec.creatures!) expect(c.kind).toBe("herd");
    expect(staticCheck(spec).issues.filter((i) => i.code.startsWith("wild.") && i.severity !== "info")).toEqual([]);
  });

  it("they survive the round trip every later stage makes", () => {
    const { spec } = rebuilt();
    const again = compile({ ...decompile(spec), seed: 1 } as unknown as Authoring).spec;
    expect(again.creatures!.map((c) => [c.id, c.regions])).toEqual(spec.creatures!.map((c) => [c.id, c.regions]));
  });

  it("without the promise the compiled game is as before", () => {
    expect(rebuilt({ animals: undefined }, []).spec.creatures ?? []).toEqual([]);
  });

  it("every open-world family honours animals", () => {
    for (const family of ["city", "survival", "core", "both"] as const) {
      const p = fleshPlan(family, { features: ["animals"], difficulty: "standard", size: "M" });
      expect(p.animals, family).toBe(true);
      const w = fleshPlan(family, { animals: ["Lion"], combat: "none", difficulty: "relaxed", size: "M" });
      expect(w.animals, family).toBe(true);
      expect(w.objectives).not.toContain("tame");
      expect(fleshSystems(w)).toContain("Animals to find in the wild: Lion");
      expect(fleshSystems(w).join(" ")).not.toMatch(/hunt and tame/);
      expect(JSON.stringify(wildSchema(w).json)).toContain("kind herd");
      expect(fleshMissionsText(w)).toContain("no camera");
    }
  });

  it("the sheet says what a photograph is here", () => {
    expect(animalsNotice(record.prompt, true)).toMatch(/^The animals you named \(lions, elephants, giraffes, birds and white rhinos\) live in the open districts.*no camera.*photo spot/);
    expect(animalsNotice(record.prompt, false)).toBe("");
    expect(animalsNotice("An open world city of crime", true)).toBe("");
  });
});
