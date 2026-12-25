import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, parseSpec, Stuff, type GameSpec, type Signature } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { verify } from "../index";
import { command, idle, put, startSim } from "./shape-kit";

type Name = keyof typeof shapeFixtures;

const lit = (name: Name, over: Partial<Signature> = {}, change: (s: GameSpec) => void = () => {}): GameSpec => {
  const spec = structuredClone(shapeFixtures[name]()) as GameSpec;
  spec.signature = { name: "The Jar", rule: "", lesson: "", power: "pour", substance: "fire", use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery", ...over };
  change(spec);
  return parseSpec(spec);
};

const GAMES: [Name, Partial<Signature>][] = [
  ["clock_top", {}], ["clock_side", {}], ["loop_top", {}], ["hold_top", {}], ["hold_side", {}], ["heist_top", {}], ["heist_side", {}],
  ["hold_top", { finale: "siege" }], ["hold_side", { finale: "siege" }], ["clock_top", { finale: "siege" }],
];

describe("fire in a game with a shape", () => {
  it.each(GAMES)("%s with %o passes the whole check", async (name, over) => {
    const { report } = await verify(lit(name, over));
    if (process.env.POUR_LOG) console.log("SHAPE", name, over.finale ?? "mastery", report.playtests.map((p) => p.outcome).join(","), JSON.stringify(report.signature), JSON.stringify(report.issues.filter((i) => i.severity !== "info").map((i) => `${i.severity} ${i.code}: ${i.message.slice(0, 260)}`)));
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code}: ${i.message}`)).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
  }, 240_000);

  it.each(["hold_top", "hold_side"] as const)("%s is won when its yard burns down in the middle of an attack", async (name) => {
    const { report } = await verify(lit(name, {}, (s) => {
      s.scars = [{ id: "yard_burned", region: "lamp_yard", kind: "burned", text: "The yard has burned down." }];
      s.rules.push({ id: "blaze", on: "var_reached", ref: "hold_round", n: 2, if: [], do: [{ do: "scar", ref: "yard_burned" }], once: true } as never);
    }));
    if (process.env.POUR_LOG) console.log("SHAPE scar", name, report.playtests.map((p) => p.outcome).join(","), JSON.stringify(report.signature));
    expect(report.issues.filter((i) => i.severity === "error" && !i.fixed).map((i) => `${i.code}: ${i.message}`)).toEqual([]);
  }, 240_000);

  it.each(["hold_top", "hold_side"] as const)("%s: the first attack waits until the player reaches the yard", (name) => {
    const spec = lit(name);
    const sim = startSim(spec);
    const yard = Object.values(sim.world.areas).find((a) => a.pads?.length && !a.id.endsWith("__finale"))!;
    const from = yard.sites![0]!.entry!;
    put(sim, yard.id, from.x, from.y);
    idle(sim, 1);
    const left = () => (sim.state.shape as { left: number }).left;
    const before = left();
    idle(sim, 40);
    expect(left()).toBe(before);
    put(sim, yard.id, yard.pads![0]!.x, yard.pads![0]!.y);
    idle(sim, 5);
    expect(left()).toBeLessThan(before);
  });

  it("a new day grows back what the last one burned", () => {
    const spec = lit("loop_top");
    const sim = startSim(spec);
    idle(sim, 0.5);
    const stuff = () => sim.state.stuff!;
    const spot = Array.from(stuff().kind).findIndex((k, i) => k === Stuff.Brush && !sim.world.areas[sim.state.areaId]!.sites?.some((s) => i % stuff().w >= s.rect.x && i % stuff().w < s.rect.x + s.rect.w));
    expect(spot).toBeGreaterThanOrEqual(0);
    const brush = () => Array.from(stuff().kind).filter((k) => k === Stuff.Brush).length;
    const before = brush();
    const area = sim.state.areaId;
    const cell = { x: (spot % stuff().w) + 0.5, y: Math.floor(spot / stuff().w) + 0.5 };
    sim.inject({ pos: { x: cell.x, y: cell.y } });
    for (let k = 0; k < 6; k++) {
      sim.step({ ...NO_INPUT, aimX: 1, aimY: 0, buttons: k % 2 ? 0 : Button.Power });
      idle(sim, 0.4);
    }
    idle(sim, 4);
    expect(brush()).toBeLessThan(before);
    command(sim, { type: "begin_round" });
    idle(sim, 2);
    expect(sim.state.areaId).toBe(area);
    expect(brush()).toBe(before);
  });
});
