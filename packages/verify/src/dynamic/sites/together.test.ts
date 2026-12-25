import { heistOf, parseSpec, type GameSpec, type PowerId, type Sim, type Site } from "@gen/spec";
import { shapeFixtures } from "@gen/spec/fixtures/shapes";
import { createSim } from "@gen/sim";
import { checkWorld } from "@gen/worldgen";
import { describe, expect, it } from "vitest";
import { verify } from "../../index";
import { staticCheck } from "../../static";
import { Bot } from "../bot";
import { NO_HINTS, play, playAsPerson, startSim, told, worldOf, type Played } from "../shape-kit";
import { proofIssues, proofOf } from "./stage";
import { unpowered } from "./without";

type Name = "heist_top" | "heist_side";

const KINDS = ["burned", "collapsed", "flooded"] as const;
const made = new Map<string, GameSpec>();

function game(name: Name, power: PowerId): GameSpec {
  const key = `${name} ${power}`;
  const kept = made.get(key);
  if (kept) return kept;
  const s = structuredClone(shapeFixtures[name]()) as GameSpec;
  s.signature = { name: "The Turn", rule: "The Turn changes the house.", lesson: "", power, use: "tap", limit: "free", strength: 3, price: "none", twists: [], finale: "mastery" };
  s.scars = s.regions.map((r, i) => ({ id: `scar_${r.id}`, region: r.id, kind: KINDS[i % KINDS.length]!, text: `${r.name} has changed.` }));
  s.rules.push({ id: "it_shows", on: "power_used", ref: "", n: 3, if: [], do: s.scars.map((x) => ({ do: "scar", ref: x.id })), once: true } as never);
  const spec = parseSpec(s);
  made.set(key, spec);
  return spec;
}

const GAMES: [Name, PowerId][] = [["heist_top", "time_stop"], ["heist_top", "size_shift"], ["heist_side", "gravity_flip"], ["heist_side", "world_swap"], ["heist_side", "recall"]];
const WAYS = ["front_door", "coal_hatch", "guard_gate"];

function proved(spec: GameSpec, p: Played, seed: number): void {
  expect(p.run.result.outcome, `${told(p)}\n${p.run.log.slice(-8).join("\n")}`).toBe("won");
  expect(p.state.scars!.map((x) => x.region).sort()).toEqual(spec.regions.map((r) => r.id).sort());
  expect(p.state.tally!.powers).toBeGreaterThan(5);
  const { proof, open } = proofOf(spec, worldOf(spec, seed), p.bot.sites!, seed);
  expect(proofIssues(spec, proof, open, true)).toEqual([]);
}

describe("a heist, a power and places that change for good", () => {
  it.each(GAMES)("%s with %s is won by every way in", (name, power) => {
    const spec = game(name, power);
    expect(staticCheck(spec).issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(checkWorld(spec, worldOf(spec, 1)).issues).toEqual([]);
    for (const way of WAYS) proved(spec, play(spec, 1, { way }), 1);
  }, 180_000);

  it("the whole check passes one", async () => {
    const { report } = await verify(structuredClone(game("heist_side", "gravity_flip")), {});
    expect(report.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(report.ok).toBe(true);
    expect(report.signature).toMatchObject({ finale: true, without: "blocked" });
  }, 180_000);

  it("the test player wins one too", () => {
    const spec = game("heist_top", "size_shift");
    proved(spec, playAsPerson(spec, 2, "standard", { way: "guard_gate" }), 2);
  }, 120_000);

  it.each(GAMES)("%s with %s cannot be entered without it", (name, power) => {
    const spec = game(name, power);
    for (const way of WAYS) {
      const bot = new Bot(createSim({ spec: unpowered(spec), world: worldOf(spec, 1), seed: 1, autostart: true }), spec, { seed: 1, hints: NO_HINTS, style: { way } });
      bot.sites!.off = true;
      while (bot.tick < 45 * 60) {
        const t = bot.tick;
        bot.decideAndStep();
        if (bot.tick === t) bot.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
        if (bot.state.areaId === heistOf(spec)!.place) break;
      }
      expect(bot.state.areaId, way).not.toBe(heistOf(spec)!.place);
    }
  }, 180_000);

  it("no way in opens inside a place that needs the power", () => {
    for (const [name, power] of GAMES) for (let seed = 1; seed <= 6; seed++) {
      const spec = game(name, power);
      for (const a of Object.values(worldOf(spec, seed).areas)) for (const s of a.sites ?? []) for (const e of a.exits.filter((x) => x.id.startsWith("way_"))) {
        const x = e.rect.x + e.rect.w / 2, y = e.rect.y + e.rect.h / 2;
        expect(x >= s.rect.x && x < s.rect.x + s.rect.w && y >= s.rect.y && y < s.rect.y + s.rect.h, `${name} ${power} seed ${seed}: ${e.id} in ${s.kind}`).toBe(false);
      }
    }
  }, 120_000);
});

describe("a place that changes while the power is on", () => {
  it.each(GAMES)("%s keeps what %s was doing", (name, power) => {
    const spec = structuredClone(game(name, power));
    spec.rules = spec.regions.map((r) => ({ id: `change_${r.id}`, on: "flag_set", ref: `change_${r.id}`, if: [], do: [{ do: "scar", ref: `scar_${r.id}` }], once: true })) as never;
    const sim = startSim(spec);
    const bot = new Bot(sim, spec, { seed: 1, hints: NO_HINTS });
    while (bot.tick < 60 * 60 && !(bot.sites!.uses > 0 && sim.state.power!.on === (power !== "recall"))) {
      const t = bot.tick;
      bot.decideAndStep();
      if (bot.tick === t) bot.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    }
    const area = sim.state.areaId;
    const site = bot.sites!.current() as Site;
    expect(site).toBeDefined();
    const { x, y, w, h } = site.rect;
    const look = (s: Sim) => Array.from({ length: w * h }, (_, i) => Number(s.solidAt(x + (i % w) + 0.5, y + Math.floor(i / w) + 0.5))).join("");
    const now = (s: Sim) => ({ solid: look(s), on: s.state.power!.on, state: s.state.power!.state, passed: [...s.state.power!.passed!] });
    const was = sim.world.areas[area];
    const [same, loaded] = [startSim(spec), startSim(spec)];
    for (const s of [same, loaded]) s.load(sim.save());
    const step = (s: Sim) => s.step({ moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 });
    step(same);
    const before = now(same);
    expect(before.on).toBe(power !== "recall");
    for (const s of [sim, loaded]) {
      s.inject({ flags: { [`change_${was!.regionId}`]: true } });
      step(s);
      expect(s.state.scars!.length).toBe(1);
      expect(s.world.areas[area]).not.toBe(was);
      expect(now(s)).toEqual(before);
    }
  }, 60_000);
});
