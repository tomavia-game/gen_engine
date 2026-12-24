/**
 * The world stage: real item counts in built worlds, in progression order.
 *
 * The count logic is pinned on the two fixtures with small, controlled edits
 * (one gate, one objective, one shop at a time), where every copy comes from a
 * beat or an action the test wrote. The sample game bundles are only smoke
 * checks: their worlds change whenever the generator does, so they assert that
 * the stage runs, returns sane structures and agrees with the bot, never exact
 * counts, paths or messages.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { GEN_PEOPLE_SEEN, GEN_ROOM_PEOPLE, parseSpec, PROPERTY, type GameSpec, type Issue } from "@gen/spec";
import { FIXTURES, OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld, checkWorld } from "@gen/worldgen";
import { CODES } from "../codes";
import { createVerify, defaultStages, staticStage, checklistStage } from "../pipeline";
import { staticCheck } from "../static";
import { describeIssues, fixture, make } from "../testkit";
import { countWorld } from "./count";
import { checkWorldCounts, openCurrency, worldStage } from "./world";
import { playthrough } from "./playtest";
import { planHints } from "./shared";
import { runStatic } from "../static";

const examples = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "pipeline", "examples");
const sample = (name: string): GameSpec => parseSpec(JSON.parse(readFileSync(join(examples, name, "bundle.json"), "utf8")).spec);

/** Static fixes first (as verify does), then the world check on a fresh world. */
function worldCheck(spec: GameSpec, fix = true) {
  const s = staticCheck(spec).spec;
  const world = buildWorld(s, s.meta.seed);
  const r = checkWorldCounts(s, world, { fix });
  return { spec: s, world, ...r };
}
const codes = (issues: Issue[], code: string) => issues.filter((i) => i.code === code);
const seen = new Set<string>();
const note = (issues: Issue[]) => { for (const i of issues) seen.add(i.code); return issues; };

/** Emberwake with the beacon key made a counted quest item (exactly one copy: its treasure) and both summit gates needing `n`. */
function beaconGate(n: number): GameSpec {
  const s = fixture("side_emberwake");
  s.items[1]!.kind = "quest";
  s.regions[1]!.connections[0]!.gate = { kind: "items", ref: "beacon_key", n };
  s.objects[0]!.gate = { kind: "items", ref: "beacon_key", n };
  return s;
}

describe("world stage: people the player must find (#316)", () => {
  const ronin = () => parseSpec((JSON.parse(readFileSync(join(examples, "../../../docs/study/2026-12-23/bundles/ronin-bridge.json"), "utf8")) as { spec: unknown }).spec);
  const hiddenIn = (world: ReturnType<typeof buildWorld>, gen?: number) => {
    const s = ronin();
    if (gen) s.meta.gen = gen;
    return note(checkWorldCounts(s, world, { fix: false }).issues).filter((i) => i.code === "world.person_hidden");
  };

  it("is an error for a game of generator version 3 and silent for a stored one", () => {
    const published = buildWorld(ronin());
    const found = hiddenIn(published, GEN_PEOPLE_SEEN);
    for (const name of ["Fumi", "Tomoe", "Jiro"]) expect(found.some((i) => i.message.includes(name)), name).toBe(true);
    expect(found.every((i) => i.severity === "error")).toBe(true);
    expect(hiddenIn(published)).toEqual([]);
  });

  it("finds nobody hidden in the same game built at version 3", () => {
    const s = ronin();
    s.meta.gen = GEN_PEOPLE_SEEN;
    expect(hiddenIn(buildWorld(s), GEN_PEOPLE_SEEN)).toEqual([]);
  });

  it("is an error for a person hidden in a room of an open world from GEN_ROOM_PEOPLE on (#327)", () => {
    const s = parseSpec((JSON.parse(readFileSync(join(examples, "../../../docs/study/2026-12-14/bundles/ringside-couriers.json"), "utf8")) as { spec: unknown }).spec);
    const published = buildWorld(s);
    const found = () => note(checkWorldCounts(s, published, { fix: false }).issues).filter((i) => i.code === "world.person_hidden");
    expect(found()).toEqual([]);
    s.meta.gen = GEN_ROOM_PEOPLE;
    expect(found().map((i) => i.severity)).toEqual(["error"]);
    expect(found()[0]!.message).toContain("int_pims_garage");
  });
});

describe("world stage: count logic on controlled specs", () => {
  it("too few copies for a gate: a small shortfall is lowered, a large one is an error (and static agrees)", () => {
    const small = worldCheck(beaconGate(2));
    note(small.issues);
    // The door and the connection it stands on carry the same gate: both are lowered, in the spec as in the world.
    expect(codes(small.issues, "world.count_lowered").map((i) => i.path).sort()).toEqual(["objects[0].gate.n", "regions[1].connections[0].gate.n"]);
    expect(small.spec.objects[0]!.gate!.n).toBe(1);
    expect(small.spec.regions[1]!.connections[0]!.gate!.n).toBe(1);
    const rebuilt = buildWorld(small.spec, small.spec.meta.seed);
    expect(countWorld(small.spec, rebuilt).shortfalls).toEqual([]);
    expect(codes(small.issues, "world.count_short")).toEqual([]);

    const big = worldCheck(beaconGate(3));
    note(big.issues);
    const short = codes(big.issues, "world.count_short");
    expect(short.length).toBeGreaterThan(0);
    expect(short[0]).toMatchObject({ severity: "error" });
    expect(short[0]!.path).toMatch(/^(objects\[0\]|regions\[1\]\.connections\[0\])\.gate\.n$/);
    expect(short[0]!.message).toMatch(/needs 3 × beacon_key; the built world places 1 \(frozen_stair 1\), but only 1 can be held/);
    expect(short[0]!.hint).toMatch(/Add 2 treasure beats with ref "beacon_key" .* or lower the count to 1/);
    expect(codes(big.issues, "world.count_lowered")).toEqual([]); // 1 of 3 is too far to lower
    expect(big.counts.entered.has("summit")).toBe(false);
    // The static layer knows this one without a world: quest items are never scattered.
    expect(staticCheck(beaconGate(3)).issues.some((i) => i.code === "item.count_short")).toBe(true);
  });

  it("the generator's progression search agrees about a short gate, and the fault is reported once", () => {
    const s = staticCheck(beaconGate(3)).spec;
    const world = buildWorld(s, s.meta.seed);
    // checkWorld counts items too and finds the summit shut behind the same gate ...
    expect(checkWorld(s, world).issues.some((i) => i.area === "summit"), JSON.stringify(checkWorld(s, world).issues)).toBe(true);
    // ... which the stage reports as the count error that names the cause, not again as world.check.
    const r = checkWorldCounts(s, world, { fix: true });
    expect(codes(r.issues, "world.count_short").length).toBeGreaterThan(0);
    expect(codes(r.issues, "world.check"), describeIssues(r.issues)).toEqual([]);
  });

  it("a generator finding no count explains is still surfaced", () => {
    const s = staticCheck(fixture("side_emberwake")).spec;
    const world = buildWorld(s, s.meta.seed);
    // Block the summit with a flag gate something sets, but out of reach: a geometry-style fault, not a count.
    const summitExit = Object.values(world.areas).flatMap((a) => a.exits).find((e) => e.toArea === "summit")!;
    summitExit.gate = { kind: "ability", ref: "glide", n: 1 };
    const r = checkWorldCounts(s, world, { fix: false });
    note(r.issues);
    expect(codes(r.issues, "world.check").some((i) => /summit/.test(i.message)), describeIssues(r.issues)).toBe(true);
    expect(r.issues.filter((i) => i.code.startsWith("world.count"))).toEqual([]);
  });

  it("too few copies for a collect objective", () => {
    const s = fixture("side_emberwake");
    s.quests[0]!.stages[1]!.objective.n = 4;
    const r = worldCheck(s);
    note(r.issues);
    expect(codes(r.issues, "world.count_short")[0]).toMatchObject({ path: "quests[0].stages[1].objective.n", severity: "error" });
    expect(codes(r.issues, "world.count_short")[0]!.message).toMatch(/needs 4 × beacon_key/);
  });

  it("too few copies for a delivery: lowered when most exist, an error otherwise", () => {
    const mk = (n: number) => { const s = fixture("top_lanternfox"); s.quests[0]!.stages[1]!.objective.n = n; return s; };
    const two = worldCheck(mk(2));
    expect(codes(two.issues, "world.count_lowered")[0]).toMatchObject({ path: "quests[0].stages[1].objective.n", fixed: true });
    expect(two.spec.quests[0]!.stages[1]!.objective.n).toBe(1);
    const three = worldCheck(mk(3));
    expect(codes(three.issues, "world.count_short")[0]).toMatchObject({ path: "quests[0].stages[1].objective.n" });
    expect(codes(three.issues, "world.count_short")[0]!.message).toMatch(/needs 3 × letter_fen delivered/);
  });

  it("a repeatable drop satisfies any count", () => {
    const s = fixture("top_lanternfox");
    Object.assign(s.enemies.find((e) => e.id === "marsh_slime")!, { archetype: "spawner", minion: "reed_stalker" });
    s.quests.push(make.quest({ id: "hoard", title: "Hoard", auto: true, stages: [{ text: "Gather glim", objective: { type: "collect", ref: "glim", n: 500 } }] }));
    s.objects[0]!.gate = { kind: "items", ref: "glim", n: 300 };
    s.regions[1]!.connections[1]!.gate = { kind: "items", ref: "glim", n: 300 };
    const r = worldCheck(s);
    expect(r.issues.filter((i) => i.code.startsWith("world.count")), describeIssues(r.issues)).toEqual([]);
    expect(r.counts.renewable.has("glim")).toBe(true);
    expect(staticCheck(s).issues.filter((i) => i.severity === "error")).toEqual([]);
  });

  it("a shop price above all the finite money is flagged; a price within it is not", () => {
    const s = fixture("top_lanternfox");
    for (const e of s.enemies) e.drops = e.drops.filter((d) => d.item !== "glim"); // no renewable glim
    const r = worldCheck(s);
    note(r.issues);
    expect(r.counts.renewable.has("glim")).toBe(false);
    const peak = r.counts.peak.get("glim")!;
    expect(peak).toBeGreaterThanOrEqual(10); // the baker's 10, and any glim the world scatters
    expect(peak).toBeLessThan(20);
    const shop = codes(r.issues, "world.shop_unaffordable");
    expect(shop.map((i) => i.path)).toEqual(["npcs[1].shop[1].price"]); // flare kit at 20; the heart bun at 5 is fine
    expect(r.spec.npcs[1]!.shop.map((e) => e.price)).toEqual([5, Math.floor(r.counts.usual.get("glim")!)]);
    expect(shop[0]!.message).toContain(`flare_kit for 20 glim, but the player never holds more than ${peak} glim`);
    // With glim dropping without end, no price is too high.
    const nest = fixture("top_lanternfox");
    Object.assign(nest.enemies.find((e) => e.id === "marsh_slime")!, { archetype: "spawner", minion: "reed_stalker" });
    expect(codes(worldCheck(nest).issues, "world.shop_unaffordable")).toEqual([]);
  });

  it("an open world counts mission rewards, herd produce and side jobs as money (#115)", () => {
    // Saltmarrow with its renewable money taken away: only story mission rewards (ECONOMY.reward tiers) pay chits.
    const s = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
    s.jobs = [];
    for (const p of s.properties ?? []) p.income = 0;
    for (const e of s.enemies) e.drops = e.drops.filter((d) => d.item !== s.progression.currency);
    for (const c of s.creatures ?? []) c.drops = c.drops.filter((d) => d.item !== s.progression.currency);
    const r = worldCheck(s);
    expect(r.counts.renewable.has(s.progression.currency)).toBe(false);
    expect(codes(r.issues, "world.shop_unaffordable"), describeIssues(r.issues)).toEqual([]);
    // A price above every reward together is still flagged.
    s.npcs.find((n) => n.shop.length)!.shop[0]!.price = 99_999;
    expect(codes(worldCheck(s).issues, "world.shop_unaffordable").length).toBe(1);
  });

  it("an open world's money counts only what the player can hold before the shop matters: not the finale's pay, not income behind a price nobody can pay (#115 review)", () => {
    // Saltmarrow with its renewable money taken away, as above.
    const poor = () => {
      const s = parseSpec(OPEN_FIXTURES.open_saltmarrow!);
      s.jobs = [];
      for (const p of s.properties ?? []) p.income = 0;
      for (const e of s.enemies) e.drops = e.drops.filter((d) => d.item !== s.progression.currency);
      for (const c of s.creatures ?? []) c.drops = c.drops.filter((d) => d.item !== s.progression.currency);
      return s;
    };
    const cur = (s: GameSpec) => s.progression.currency;
    const money = (s: GameSpec) => { const r = worldCheck(s); return { ...openCurrency(r.spec, cur(r.spec), r.counts), issues: codes(r.issues, "world.shop_unaffordable") }; };
    const base = money(poor());
    expect(base.renewable).toBe(false);
    // The finale's reward is not money for a shop: it is paid after the last purchase that could matter.
    const finaleIdx = poor().quests.findIndex((q) => q.mission?.kind === "finale");
    const withFinale = poor();
    withFinale.quests[finaleIdx]!.rewards.push(make.action({ do: "give_item", ref: withFinale.progression.currency, n: 50_000 }));
    expect(money(withFinale).finite).toBe(base.finite);
    // The same pay from a mission before it counts.
    const early = poor();
    early.quests[0]!.rewards.push(make.action({ do: "give_item", ref: early.progression.currency, n: 500 }));
    expect(money(early).finite).toBe(base.finite + 500);
    // Income from a property dearer than everything the player can hold pays for nothing: the high price is still flagged.
    const dear = poor();
    dear.properties![0]!.income = 5;
    dear.properties![0]!.price = 5;
    dear.npcs.find((n) => n.shop.length)!.shop[0]!.price = 99_999;
    expect(PROPERTY.price[4]!).toBeGreaterThan(base.finite);
    expect(money(dear).renewable).toBe(false);
    expect(money(dear).issues.length).toBe(1);
    // A property within reach pays rent: then no price is out of reach.
    const cheap = poor();
    cheap.properties![0]!.income = 1;
    cheap.properties![0]!.price = 1;
    cheap.npcs.find((n) => n.shop.length)!.shop[0]!.price = 99_999;
    expect(PROPERTY.price[0]!).toBeLessThanOrEqual(base.finite);
    expect(money(cheap).renewable).toBe(true);
    expect(money(cheap).issues).toEqual([]);
    // A side job done in a car had only with that dear property pays for nothing; on foot it pays.
    const job = (vehicle: string) => {
      const s = poor();
      s.properties![0]!.price = 5;
      s.properties![0]!.vehicle = "own_car";
      s.vehicles = [...(s.vehicles ?? []), { ...structuredClone(s.vehicles![0]!), id: "own_car", traffic: 0 }];
      s.jobs = [{ id: "fares", name: "Fares", kind: "taxi", vehicle, at: "", faction: "", target: "", item: "", pay: 2, regions: [] }];
      return s;
    };
    expect(money(job("own_car")).renewable).toBe(false);
    expect(money(job("")).renewable).toBe(true);
  });

  it("Woolwind: wool tufts from Granny, mission rewards and the Cloud Sheep pay for Tamsin's shop (#115)", () => {
    const s = parseSpec(JSON.parse(readFileSync(join(examples, "..", "src", "testing", "study", "sky-shepherd.spec.json"), "utf8")));
    expect(codes(worldCheck(s).issues, "world.shop_unaffordable")).toEqual([]);
  });

  it("copies from one branch of a choice meet a count only for players who pick it: a warning, not an error", () => {
    const mk = (both: boolean) => {
      const s = beaconGate(2);
      // Tamsin's two answers both commit (each sets a flag). One hands over a second key through a rule.
      const ask = s.dialogues[0]!.nodes.find((n) => n.id === "ask")!;
      ask.choices[0]!.do.push(make.action({ do: "set_flag", ref: "took_spare_key" }));
      s.rules.push(make.rule({ id: "spare_key", on: "flag_set", ref: "took_spare_key", do: [make.action({ do: "give_item", ref: "beacon_key", n: 1 })] }));
      if (both) ask.choices[1]!.do.push(make.action({ do: "give_item", ref: "beacon_key", n: 1 }));
      return s;
    };
    const one = worldCheck(mk(false));
    note(one.issues);
    expect(one.issues.filter((i) => i.code === "world.count_short" || i.code === "world.count_lowered"), describeIssues(one.issues)).toEqual([]);
    const fragile = codes(one.issues, "world.count_fragile");
    expect(fragile.length).toBeGreaterThan(0);
    expect(fragile[0]).toMatchObject({ severity: "warn" });
    expect(fragile[0]!.message).toMatch(/needs 2 × beacon_key.*only 1 can be held.*picks one particular choice/);
    // Every branch gives a key: the second copy is certain.
    const both = worldCheck(mk(true));
    expect(both.issues.filter((i) => i.code.startsWith("world.count")), describeIssues(both.issues)).toEqual([]);
  });

  it("a delivery the quest asks for before a gate that needs the same copies is a warning", () => {
    const s = beaconGate(2);
    s.player.items = [{ item: "beacon_key", n: 1 }];
    // Tamsin wants one key at once; held back until after the summit, two pass the gate.
    s.quests[0]!.stages.unshift({ text: "Show Tamsin the key", objective: { type: "deliver", ref: "beacon_key", to: "old_tamsin", n: 1 }, then: [] });
    const r = worldCheck(s);
    note(r.issues);
    expect(r.issues.filter((i) => i.code === "world.count_short"), describeIssues(r.issues)).toEqual([]);
    expect(codes(r.issues, "world.count_fragile").some((i) => /needs 2 × beacon_key/.test(i.message)), describeIssues(r.issues)).toBe(true);
    // The generous count holds the delivery back; the strict one hands it over first.
    expect(countWorld(r.spec, r.world).shortfalls).toEqual([]);
    expect(countWorld(r.spec, r.world, new Map(), { strict: true }).shortfalls.some((sf) => sf.item === "beacon_key" && sf.have === 1)).toBe(true);
  });

  for (const name of ["side_emberwake", "top_lanternfox"]) {
    it(`fixture ${name} has no world issues`, () => {
      const r = worldCheck(FIXTURES[name]!);
      const known = name === "top_lanternfox" ? ["world.shop_unaffordable:npcs[1].shop[1].price:true"] : [];
      expect(r.issues.map((i) => `${i.code}:${i.path}:${i.fixed}`), describeIssues(r.issues)).toEqual(known);
      expect(r.counts.entered.size).toBe(3);
    });
  }

  it("a region with an enemy mix and almost nobody in it is a warning (#19)", () => {
    const s = staticCheck(FIXTURES.top_lanternfox!).spec;
    const world = buildWorld(s, s.meta.seed);
    const road = world.areas.marsh_road!;
    road.spawns = road.spawns.filter((x) => x.kind !== "enemy").concat(road.spawns.filter((x) => x.kind === "enemy").slice(0, 1));
    const r = checkWorldCounts(s, world, { fix: false });
    note(r.issues);
    const sparse = codes(r.issues, "world.sparse_region");
    expect(sparse.map((i) => [i.path, i.severity]), describeIssues(r.issues)).toEqual([[`regions[${s.regions.findIndex((x) => x.id === "marsh_road")}]`, "warn"]]);
    expect(sparse[0]!.message).toMatch(/marsh_road holds 1 enemy in \d+ walkable tiles/);
  });

  it("a key item lying twice, an item sealed from an unarmed hero and a fight's place outside the fight are warnings on a stored game, errors at version 3 (#307, #299, #328)", () => {
    for (const [slug, code] of [["museum-night", "world.item_doubled"], ["pharaoh-tiles", "world.item_sealed"], ["white-cell", "world.fight_place_outside"]] as const) {
      const bundle = join(dirname(fileURLToPath(import.meta.url)), "../../../../docs/study/2026-12-23/bundles", `${slug}.json`);
      const s = parseSpec(JSON.parse(readFileSync(bundle, "utf8")).spec);
      const world = buildWorld({ ...s, meta: { ...s.meta, gen: undefined } });
      const severity = (gen?: number) => new Set(codes(note(checkWorldCounts({ ...s, meta: { ...s.meta, gen } }, world, { fix: false }).issues), code).map((i) => i.severity));
      expect(severity(), slug).toEqual(new Set(["warn"]));
      expect(severity(3), slug).toEqual(new Set(["error"]));
    }
  });

  it("a payer behind a door that needs its payment is an error at version 3 (#307)", () => {
    const bundle = join(dirname(fileURLToPath(import.meta.url)), "../../../../docs/study/2026-12-23/bundles/rooftop-post.json");
    const s = parseSpec(JSON.parse(readFileSync(bundle, "utf8")).spec);
    for (const r of s.regions) r.beats = r.beats.filter((b) => b.ref !== "sail_jacket");
    s.objects.push({ ...structuredClone(s.objects.find((o) => o.id === "door_market")!), id: "door_lanes", region: "laundry_lanes", gate: { kind: "ability", ref: "glide", n: 1 } });
    const beats = s.regions.find((r) => r.id === "laundry_lanes")!.beats;
    beats.splice(beats.findIndex((b) => b.ref === "washline_mailbox"), 0, { beat: "key_door", ref: "door_lanes" });
    const found = codes(note(checkWorldCounts(s, buildWorld(s), { fix: false }).issues), "world.payer_behind_payment");
    expect(found.map((i) => i.severity)).toEqual(["error"]);
  });

  it("covers every world code", () => {
    const missing = Object.keys(CODES).filter((k) => k.startsWith("world.") && !seen.has(k));
    expect(missing).toEqual([]);
  });
});

describe("world stage: sample games (smoke)", () => {
  // The bundles do not change, but their worlds change with the generator: no exact counts, paths or text here.
  for (const name of ["cozy_mole_post_office", "metroidvania_clockwork_city", "boss_rush_four_seasons"]) {
    it(`${name}: the stage runs, its findings are well formed, and it agrees with the bot`, () => {
      const r = worldCheck(sample(name));
      expect(r.counts.entered.has(r.world.startArea)).toBe(true);
      for (const i of r.issues) {
        expect(CODES[i.code as keyof typeof CODES], i.code).toBeDefined();
        expect(i.message.length).toBeGreaterThan(0);
        if (i.code.startsWith("world.count")) expect(i.path).toMatch(/\.n$/);
      }
      // A world the count calls complete has no shortfall; a shortfall names a closed gate or a waiting stage.
      if (!r.counts.closed.some((c) => / items /.test(c))) expect(codes(r.issues, "world.count_short").filter((i) => /gate/.test(i.path))).toEqual([]);

      const { run } = playthrough(r.spec, r.world, { seed: r.spec.meta.seed, hints: planHints({ static: runStatic(r.spec) }) });
      const out = run.result;
      if (out.outcome === "won") {
        expect(codes(r.issues, "world.count_short"), describeIssues(r.issues)).toEqual([]);
      } else {
        // When the bot stalls on a count, the stage has already named that item.
        const m = /needs (\d+) (\w+)/.exec(out.stuck?.objective ?? "");
        if (m) expect(r.issues.some((i) => i.code.startsWith("world.count") && i.message.includes(`× ${m[2]}`)), `${JSON.stringify(out.stuck)}\n${describeIssues(r.issues)}`).toBe(true);
      }
    }, 60_000);
  }
});

describe("world stage in verify", () => {
  it("runs before playtests, reports a short gate, and re-runs static checks on a fixed spec", async () => {
    const v = createVerify({ stages: [staticStage(), checklistStage, worldStage] });
    const short = await v(beaconGate(3));
    expect(short.report.ok).toBe(false);
    expect(short.report.issues.some((i) => i.code === "world.count_short" && i.severity === "error")).toBe(true);

    // The static layer flags the two-key gate too (one guaranteed copy); once the world stage lowers it, that finding goes.
    expect(staticCheck(beaconGate(2)).issues.some((i) => i.code === "item.count_short" && !i.fixed)).toBe(true);
    const fixed = await v(beaconGate(2));
    expect(fixed.spec.objects[0]!.gate!.n).toBe(1);
    expect(fixed.report.issues.some((i) => i.code === "world.count_lowered" && i.fixed)).toBe(true);
    expect(fixed.report.issues.filter((i) => i.severity === "error" && !i.fixed), describeIssues(fixed.report.issues)).toEqual([]);
    expect(defaultStages().map((s) => s.name).slice(0, 4)).toEqual(["static", "checklist", "world", "playtest"]);
  });

  it("static count warnings on scattered items are settled by the world", async () => {
    const s = fixture("side_emberwake");
    s.quests[1]!.stages[0]!.objective.n = 3; // ember shards: scattered and dropped
    const v = createVerify({ stages: [staticStage(), checklistStage, worldStage] });
    const { report } = await v(s);
    expect(report.issues.filter((i) => i.code === "quest.item_unobtainable" && i.severity !== "info")).toEqual([]);
  });
});
