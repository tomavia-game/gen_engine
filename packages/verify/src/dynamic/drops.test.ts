import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { verify } from "../pipeline";
import { countWorld } from "./count";
import { checkWorldCounts } from "./world";
import { playthrough } from "./playtest";
import { planHints } from "./shared";
import { runStatic } from "../static";
import { make } from "../testkit";

const ronin = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../../docs/study/2026-12-23/data/ronin-bridge/bundle.json", import.meta.url), "utf8")).spec);
const lantern = (): GameSpec => parseSpec(structuredClone(FIXTURES.top_lanternfox));
const count = (s: GameSpec) => countWorld(s, buildWorld(s, s.meta.seed));
const cur = (s: GameSpec) => s.progression.currency;

describe("money from enemies that do not come back is finite (#86, ronin-bridge)", () => {
  it("counts the coins the world can pay, and names Iron Armour as beyond them", () => {
    const s = ronin();
    const c = count(s);
    expect(c.renewable.has(cur(s))).toBe(false);
    expect(c.peak.get(cur(s))).toBeGreaterThan(10);
    expect(c.peak.get(cur(s))).toBeLessThan(30);
    expect(c.usual.get(cur(s))!).toBeLessThan(c.peak.get(cur(s))!);
    const { issues } = checkWorldCounts(s, buildWorld(s, s.meta.seed), { fix: false });
    expect(issues.filter((i) => i.code === "world.shop_unaffordable").map((i) => [i.path, i.fixed])).toEqual([["npcs[1].shop[1].price", undefined]]);
    expect(issues.find((i) => i.code === "world.shop_unaffordable")!.message).toContain("iron_armour for 30");
  });

  it("verification prices the bracer at what the bots hold before the boss, and every good within what the world pays", async () => {
    const { spec, report } = await verify(ronin());
    const shop = spec.npcs[1]!.shop;
    const price = (id: string) => shop.find((e) => e.item === id)!.price;
    const c = count(spec);
    for (const e of shop) expect(e.price, e.item).toBeLessThanOrEqual(c.usual.get(cur(spec))!);
    expect(price("iron_armour")).toBeGreaterThan(price("lacquered_bracer"));
    expect(price("lacquered_bracer")).toBeGreaterThanOrEqual(price("rice_ball"));
    const hints = planHints({ static: runStatic(ronin(), {}) });
    for (const skill of ["low", "mid", "high"] as const) {
      const { bot } = playthrough(ronin(), buildWorld(ronin(), spec.meta.seed), { seed: spec.meta.seed, skill, hints });
      expect(bot.wallet.marks.find((m) => m.kind === "boss")!.earned, skill).toBeGreaterThanOrEqual(price("lacquered_bracer"));
    }
    expect(report.issues.filter((i) => i.code === "world.shop_unaffordable" || i.code === "playtest.shop_unaffordable").every((i) => i.fixed)).toBe(true);
    expect(report.issues.filter((i) => i.code === "human.shop_named")).toEqual([]);
  }, 300_000);
});

describe("which enemies come back (#86)", () => {
  const minionDrops = (archetype: "spawner" | "chaser") => {
    const s = lantern();
    for (const e of s.enemies) e.drops = e.id === "ink_moth" ? [{ item: "glim", chance: 0.1 }] : [];
    s.enemies.find((e) => e.id === "inkwell")!.archetype = archetype;
    for (const b of s.bosses) for (const p of b.phases) p.attacks = p.attacks.filter((a) => a.pattern !== "summon");
    return count(s).renewable.has("glim");
  };
  it("a nest sends its minions without end; the same enemy without the nest does not", () => {
    expect(minionDrops("spawner")).toBe(true);
    expect(minionDrops("chaser")).toBe(false);
  });

  it("a rule that repeats sends enemies without end, one that fires once sends its number", () => {
    const at = (once: boolean) => {
      const s = lantern();
      for (const e of s.enemies) e.drops = e.id === "mill_rat" ? [{ item: "flare_kit", chance: 1 }] : [];
      for (const r of s.regions) r.enemies = [];
      s.rules.push(make.rule({ id: "rats", on: "enter_region", ref: "lowmarsh", once, do: [{ do: "spawn_enemy", ref: "mill_rat", n: 3 }] }));
      const world = buildWorld(lantern(), lantern().meta.seed);
      for (const a of Object.values(world.areas)) a.spawns = a.spawns.filter((x) => x.kind !== "enemy");
      return countWorld(s, world);
    };
    expect(at(false).renewable.has("flare_kit")).toBe(true);
    expect(at(true).renewable.has("flare_kit")).toBe(false);
    expect(at(true).fromEnemies.get("flare_kit")).toBe(3);
  });

  it("a swarm brings its group, a splitter its parts", () => {
    const most = (archetype: "swarm" | "splitter" | "chaser") => {
      const s = lantern();
      for (const e of s.enemies) e.drops = e.id === "mill_rat" ? [{ item: "glim", chance: 0.5 }] : [];
      Object.assign(s.enemies.find((e) => e.id === "mill_rat")!, { archetype });
      const world = buildWorld(lantern(), lantern().meta.seed);
      return countWorld(s, world).fromEnemies.get("glim")!;
    };
    expect(most("swarm")).toBe(most("chaser") * 4);
    expect(most("splitter")).toBe(most("chaser") * 3);
  });
});
