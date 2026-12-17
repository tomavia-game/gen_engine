import { describe, expect, it } from "vitest";
import { OPEN_FIXTURES, REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { ECONOMY, districtAt, parseSpec, type Block, type GameSpec } from "@gen/spec";
import { IdTable } from "./ids";
import { recipeOutput } from "./open/tables";
import { compile, type Authoring } from "./compile";
import { settleRecipeInputs, settleStages } from "./open/missions";
import { settleHeldCollects } from "./open/sense";
import { breakToolCycles, priceTier } from "./open/closure";
import { decompile } from "./decompile";
import { collectRefs, refExists } from "./refs";
import { arbitrary, schemaSize } from "../schema/builder";
import { briefOpenSchema, craftingSchema, missionsSchema, sandboxSchema } from "../authoring/open";
import { briefSchema, encountersSchema, narrativeSchema, skeletonSchema, tablesSchema } from "../authoring/schemas";
import { rng } from "../util/text";
import { sealFinale } from "./open/seals";
import { finaleSeal, findRacesNotRaced, staticCheck } from "@gen/verify";
import { buildWorld } from "@gen/worldgen";
import { firstLook, renderFirstLook, truthOf } from "../text/comprehension";
import { stepPhrase } from "../text/templates";

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const fromFixture = (spec: GameSpec): Authoring => {
  const d = decompile(spec);
  return { seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables, open: d.open };
};
/** Stages as authored, without the time_out compile adds to every timed stage (docs/OPENWORLD.md). */
const stagesOf = (q: GameSpec["quests"][number]) =>
  q.stages.map((s) => ({ objective: s.objective, begin: s.begin, timer: s.timer, fail: (s.fail ?? []).filter((f) => f.kind !== "time_out" || !s.timer), then: s.then }));

/**
 * What a round trip may legitimately change, because code owns it and re-derives it:
 * - shop prices are authored as tiers, so a hand-set price between two tiers comes back at
 *   the nearest tier's price (Saltmarrow's vest at 100 chits is the 60-chit tier);
 * - a crop's harvest gives back one seed to plant again (compile/open/flesh/build.ts); the
 *   authored sections carry no seed count, so a hand-set count comes back as one;
 * - a side mission or activity written without an act takes the act of the mission it
 *   requires (compile/open/story.ts, assignActs), which offers it exactly when before.
 */
const asAuthored = (spec: GameSpec): GameSpec => {
  const s = clone(spec);
  if (s.open?.story?.acts.length) {
    for (const q of s.quests) {
      const m = q.mission;
      if (!m || m.kind === "story" || m.kind === "finale" || m.act) continue;
      m.act = s.quests.find((x) => x.id === m.requires[0]?.ref)?.mission?.act ?? 1;
    }
  }
  for (const n of s.npcs) for (const x of n.shop) x.price = ECONOMY.price[priceTier(x.price)]!;
  for (const b of s.blocks ?? []) {
    if (b.kind !== "crop") continue;
    const seed = s.items.find((i) => i.kind === "seed" && i.ref === b.id);
    for (const d of b.drops) if (d.item === seed?.id) d.n = 1;
  }
  return s;
};

describe("open-world round trip", () => {
  for (const [name, fixture] of Object.entries(OPEN_FIXTURES)) {
    it(`${name}: decompile -> compile keeps the open world`, () => {
      const spec = asAuthored(fixture);
      const { spec: out, repairs } = compile(fromFixture(fixture));
      expect(out.open).toEqual(spec.open);
      expect(out.meta.render).toBe("3d");
      expect(out.lose.death).toBe("respawn");
      // The fleshed-out tables (docs/FLESHOUT.md) come back whole.
      for (const k of ["vehicles", "factions", "peds", "blocks", "recipes", "creatures", "jobs", "properties"] as const) expect(out[k], k).toEqual(spec[k]);
      expect(out.regions.map((r) => [r.id, r.layout, r.district, r.landmarks, r.enemies])).toEqual(spec.regions.map((r) => [r.id, r.layout, r.district, r.landmarks, r.enemies]));
      expect(out.items.map((i) => [i.id, i.kind, i.ref, i.n])).toEqual(spec.items.map((i) => [i.id, i.kind, i.ref, i.n]));
      expect(out.weapons.map((w) => [w.id, w.kind, w.ammo, w.mag])).toEqual(spec.weapons.map((w) => [w.id, w.kind, w.ammo, w.mag]));
      expect(out.enemies.map((e) => e.faction)).toEqual(spec.enemies.map((e) => e.faction));
      expect(out.npcs.map((n) => [n.id, n.faction, n.shop])).toEqual(spec.npcs.map((n) => [n.id, n.faction, n.shop]));
      expect(out.quests.map((q) => q.id)).toEqual(spec.quests.map((q) => q.id));
      for (const q of spec.quests) {
        const got = out.quests.find((x) => x.id === q.id)!;
        expect(got.mission, q.id).toEqual(q.mission);
        expect([got.main, got.auto], q.id).toEqual([q.main, q.auto]);
        expect(stagesOf(got), q.id).toEqual(stagesOf(q));
        expect(got.rewards, q.id).toEqual(q.rewards);
      }
      expect(out.win).toEqual(spec.win);
      expect(out.rules).toEqual(spec.rules);
      expect(out.objects).toEqual(spec.objects);
      // The characters' barks and what the player starts able to do (climb, vault, sneak) survive too.
      expect(out.npcs.map((n) => [n.id, n.barks])).toEqual(spec.npcs.map((n) => [n.id, n.barks]));
      expect([...out.player.abilities].sort()).toEqual([...spec.player.abilities].sort());
      // Well-formed input needs no structural repairs.
      expect(repairs.filter((r) => /dropped|unreachable|could never|open world:|tool gate|became the finale|cycle|filled/.test(r))).toEqual([]);
    });
  }

  it("an authored islands layout comes out as open.layout islands and round-trips; land stays absent", () => {
    const fixture = clone(OPEN_FIXTURES.open_saltmarrow!);
    fixture.open!.layout = "islands";
    const a = fromFixture(fixture);
    expect(a.open!.briefOpen!.layout).toBe("islands");
    const out = compile(a).spec;
    expect(out.open!.layout).toBe("islands");
    expect(compile(fromFixture(out)).spec.open!.layout).toBe("islands");
    // Land (written or left out) keeps the field absent: land games are byte-identical to before.
    const land = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    expect(land.open!.briefOpen!.layout).toBe("land");
    expect("layout" in compile(land).spec.open!).toBe(false);
    const missing = fromFixture(OPEN_FIXTURES.open_saltmarrow!);
    delete (missing.open!.briefOpen as { layout?: string }).layout;
    expect("layout" in compile(missing).spec.open!).toBe(false);
  });

  it("a boat crossing over open sky (islands, an airy district) asks for a hover vehicle, else becomes a bridge shut behind a mission", () => {
    const sky = (hover: boolean) => {
      const f = clone(OPEN_FIXTURES.open_saltmarrow!);
      f.open!.layout = "islands";
      f.regions.find((r) => r.id === "palm_heights")!.biome = "sky_islands";
      f.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "palm_heights")!.gate = { kind: "vehicle", ref: "boat", n: 1 };
      if (hover) f.vehicles!.push({ ...f.vehicles!.find((v) => v.kind === "boat")!, id: "sky_skimmer", name: "Sky Skimmer", kind: "hover" });
      const out = compile(fromFixture(f));
      const gate = out.spec.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "palm_heights")!.gate;
      return { gate, repairs: out.repairs, codes: staticCheck(out.spec).issues.map((i) => i.code) };
    };
    const withHover = sky(true);
    expect(withHover.gate).toMatchObject({ kind: "vehicle", ref: "hover" });
    expect(withHover.repairs.some((r) => /crossed open sky by boat; it needs a hover vehicle/.test(r))).toBe(true);
    expect(withHover.codes).not.toContain("open.sky_boat");
    const none = sky(false);
    expect(none.gate?.kind).toBe("quest");
    expect(none.repairs.some((r) => /crossed open sky by boat and the game has no hover vehicle; it is a bridge shut until mission/.test(r))).toBe(true);
    expect(none.codes).not.toContain("open.sky_boat");
    // Under a sea the same boat crossing stands.
    const f = clone(OPEN_FIXTURES.open_saltmarrow!);
    f.open!.layout = "islands";
    f.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "palm_heights")!.gate = { kind: "vehicle", ref: "boat", n: 1 };
    const sea = compile(fromFixture(f)).spec.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "palm_heights")!.gate;
    expect(sea).toMatchObject({ kind: "vehicle", ref: "boat" });
  });

  it("keeps every regional game exactly as before (no open block, 2D)", () => {
    for (const spec of Object.values(REGIONAL_FIXTURES)) {
      const d = decompile(spec);
      expect(d.open).toBeUndefined();
      const out = compile({ seed: spec.meta.seed, axes: d.axes, brief: d.brief, skeleton: d.skeleton, narrative: d.narrative, encounters: d.encounters, tables: d.tables }).spec;
      expect(out.open).toBeUndefined();
      expect(out.vehicles).toBeUndefined();
      expect(out.meta.render).toBe("2d");
    }
  });
});

describe("open-world compile fills what the design says code owns", () => {
  const city = () => fromFixture(OPEN_FIXTURES.open_saltmarrow!);
  const survival = () => fromFixture(OPEN_FIXTURES.open_sundered_vale!);

  it("chains story missions, keeps one finale and wins by it", () => {
    const a = city();
    for (const m of a.open!.missions!.missions) m.requires = [];
    const fin = a.open!.missions!.missions.find((m) => m.kind === "finale")!;
    fin.kind = "story";
    const { spec } = compile(a);
    const story = spec.quests.filter((q) => q.mission?.kind === "story");
    for (let i = 1; i < story.length; i++) expect(story[i]!.mission!.requires.map((g) => g.ref)).toEqual([story[i - 1]!.id]);
    const finales = spec.quests.filter((q) => q.mission?.kind === "finale");
    expect(finales).toHaveLength(1);
    expect(spec.win).toMatchObject({ kind: "quest", ref: finales[0]!.id });
    for (const q of spec.quests.filter((x) => x.mission?.kind === "activity")) expect(q.mission!.requires.map((g) => g.ref)).toEqual([story[0]!.id]);
  });

  // Study round A: sky-shepherd shipped with win "boss" and a finale that never fights it (unwinnable);
  // ringside-couriers with a flag win a lever sets (won in 130 s without a mission).
  it("an open world's win is its finale whatever kind was written; a peaceful game gets no boss stage", () => {
    for (const [kind, ref] of [["flag", "tower_lever_on"], ["survive", ""]] as const) {
      const a = fromFixture(OPEN_FIXTURES.open_saltmarrow);
      (a.skeleton as { win: unknown }).win = { kind, ref, n: 0, text: "Done." };
      const out = compile(a);
      const fin = out.spec.quests.find((q) => q.mission?.kind === "finale")!;
      expect(out.spec.win).toMatchObject({ kind: "quest", ref: fin.id });
      expect(out.repairs.some((f) => /an open world is won by its finale/.test(f))).toBe(true);
    }
    // A boss win stays when defeating that boss is the finale's last stage: the two agree.
    const kept = fromFixture(OPEN_FIXTURES.open_saltmarrow);
    (kept.skeleton as { win: unknown }).win = { kind: "boss", ref: "glass_queen", n: 0, text: "Done." };
    expect(compile(kept).spec.win).toMatchObject({ kind: "boss", ref: "glass_queen" });
    // The finale without its defeat stage: a game with fighting gets the stage back, a peaceful one does not.
    const strip = (combat: string) => {
      const a = fromFixture(OPEN_FIXTURES.open_saltmarrow);
      (a.axes as { combat: string }).combat = combat;
      (a.skeleton as { win: unknown }).win = { kind: "boss", ref: "glass_queen", n: 0, text: "Done." };
      const q = a.open!.missions!.missions.find((m) => m.kind === "finale")!;
      q.stages = q.stages.filter((st) => st.type !== "defeat");
      const out = compile(a);
      const fin = out.spec.quests.find((x) => x.mission?.kind === "finale")!;
      expect(out.spec.win).toMatchObject({ kind: "quest", ref: fin.id });
      return fin.stages.some((st) => st.objective.type === "defeat");
    };
    expect(strip("mixed")).toBe(true);
    expect(strip("none")).toBe(false);
  });

  it("keeps timers only on route objectives, with a time_out fail, and adds the begin actions objectives need", () => {
    const a = survival();
    a.open!.missions!.missions[0]!.stages[0]!.timer = 3; // gather: no timer
    const c = city();
    const steal = c.open!.missions!.missions[0]!.stages[0]!;
    steal.begin = { do: "", ref: "", n: 0, at: "", text: "" };
    steal.timer = 2;
    const s = compile(a).spec;
    expect(s.quests[0]!.stages[0]!.timer).toBeUndefined();
    const cs = compile(c).spec;
    const st = cs.quests[0]!.stages[0]!;
    expect(st.timer).toBe(2);
    expect(st.fail!.some((f) => f.kind === "time_out")).toBe(true);
    expect(st.begin!.some((b) => b.do === "spawn_vehicle" && b.ref === "courier_van")).toBe(true);
  });

  it("a race to a place off the roads stays a race and finishes at the district beside it (#248)", () => {
    const c = city();
    const m = c.open!.missions!.missions.find((x) => x.id === "a_harbor_sprint")!;
    m.stages[0]!.to = "queen_office"; // inside Nightjar Tower, a dungeon region reached from Glass Mile
    m.stages[0]!.text = "Race to the Queen's Office";
    const { spec, repairs } = compile(c);
    const st = spec.quests.find((q) => q.id === "a_harbor_sprint")!.stages[0]!;
    const glass = spec.regions.find((r) => r.id === "glass_mile")!;
    expect(st.objective.type).toBe("race");
    expect(glass.landmarks.some((l) => l.id === st.objective.to)).toBe(true);
    expect(st.timer).toBe(3);
    expect(st.fail!.some((f) => f.kind === "time_out")).toBe(true);
    expect(st.text).toMatch(/^Race to /);
    expect(st.text).not.toMatch(/Queen/);
    expect(repairs.join(" ")).toMatch(/race to queen_office in nightjar_tower .+ now finishes at/);
    expect(findRacesNotRaced(spec)).toEqual([]);
  });

  it("starts a chase target a district away from where the mission is taken and where the chase ends (round A, ringside-couriers-04)", () => {
    const district = (spec: GameSpec, id: string) => spec.regions.find((r) => r.landmarks.some((l) => l.id === id))!.id;
    const startOf = (c: Authoring, at: string) => {
      const m = c.open!.missions!.missions.find((x) => x.id === "m3_runner")!;
      m.stages[0]!.begin = { do: at === "-" ? "" : "spawn_vehicle", ref: at === "-" ? "" : "runner_car", n: 1, at: at === "-" ? "" : at, text: "" };
      const { spec, repairs } = compile(c);
      const st = spec.quests.find((q) => q.id === "m3_runner")!.stages[0]!;
      return { spec, at: st.begin!.find((b) => b.do === "spawn_vehicle" && b.ref === "runner_car")!.at, repairs };
    };
    // Written with no spawn, and written at the giver's own door: both start a district away from both ends.
    for (const at of ["-", "rooks_garage"]) {
      const r = startOf(city(), at);
      const giver = r.spec.npcs.find((n) => n.id === "rook_tamsin")!.at;
      expect(district(r.spec, r.at)).not.toBe(district(r.spec, giver));
      expect(district(r.spec, r.at)).not.toBe(district(r.spec, "lighthouse_point"));
      expect(r.at).not.toBe(r.spec.open!.home);
      if (at !== "-") expect(r.repairs.join(" ")).toMatch(/chase of runner_car starts at .+, not rooks_garage/);
    }
    // A fair place as written stays.
    expect(startOf(city(), "glass_plaza").at).toBe("glass_plaza");
  });

  it("creates the home landmark, district settings and points of interest when the settings stage failed", () => {
    const a = city();
    a.open = { ...a.open!, briefOpen: null };
    const { spec } = compile(a);
    expect(spec.open!.home).toBeTruthy();
    const start = spec.regions.find((r) => r.id === spec.start)!;
    expect(start.landmarks.find((l) => l.id === spec.open!.home)!.poi).toBe("safehouse");
    for (const r of spec.regions.filter((x) => x.layout === "top_open")) {
      expect(r.district, r.id).toBeDefined();
      for (const l of r.landmarks) expect(l.poi, l.id).toBeDefined();
    }
    expect(spec.open!.wanted.faction).toBe("harbor_watch");
    expect(spec.open!.startVehicle).toBe("scooter");
  });

  it("a recipe whose output names a block makes that block's placing item, not a similar material", () => {
    // From a real run: the model wrote the block id "wood_wall" as the output; by name it is nearest the material "wood".
    const item = new IdTable("item");
    for (const [id, name] of [["wood", "Wood"], ["wooden_wall", "Wooden Wall"]]) item.add(id, name);
    const block = new IdTable("block");
    block.add("wood_wall", "Wood Wall");
    const ctx = { t: { item, block } } as unknown as Parameters<typeof recipeOutput>[0];
    const blocks = [{ id: "wood_wall", item: "wooden_wall" }] as Block[];
    expect(recipeOutput(ctx, blocks, "wood_wall")).toBe("wooden_wall");
    expect(recipeOutput(ctx, blocks, "Wood")).toBe("wood");
    expect(recipeOutput(ctx, blocks, "wooden wall")).toBe("wooden_wall");
  });

  it("a recipe named for a block nothing makes, written with a material as its output, makes the block's item", () => {
    // From a real run: "make_wood_wall" made "wood", so the shelter mission could not be built.
    const a = survival();
    a.open!.crafting!.recipes.find((x) => x.item === "plank_wall_item")!.item = "oak_log";
    const { spec, repairs } = compile(a);
    expect(spec.recipes!.filter((x) => x.item === "plank_wall_item")).toHaveLength(1);
    expect(repairs.some((r) => /plank_wall: made oak_log, but it is named for the plank_wall block/.test(r)), repairs.join("\n")).toBe(true);
  });

  it("closes the survival ladder: stations, tool items with recipes, seals and abundance", () => {
    const a = survival();
    const cr = a.open!.crafting!;
    cr.recipes = cr.recipes.filter((r) => r.item !== "iron_pick" && r.item !== "furnace_item");
    cr.blocks = cr.blocks.filter((b) => b.kind !== "seal");
    cr.blocks.find((b) => b.id === "iron_rock")!.abundance = 0;
    const { spec, repairs } = compile(a);
    const blocks = spec.blocks!;
    expect(blocks.some((b) => b.kind === "seal" && b.tool === "pick" && b.tier === 2)).toBe(true);
    expect(blocks.some((b) => b.kind === "seal" && b.tool === "pick" && b.tier === 3)).toBe(true);
    expect(spec.recipes!.some((r) => r.item === "iron_pick")).toBe(true);
    expect(spec.recipes!.some((r) => r.item === "furnace_item")).toBe(true);
    expect(blocks.find((b) => b.id === "iron_rock")!.abundance).toBeGreaterThanOrEqual(2);
    // The tool gates stay: the ladder is solvable in code.
    expect(spec.regions.find((r) => r.id === "stonebarrow")!.connections.filter((c) => c.gate?.kind === "tool")).toHaveLength(2);
    expect(repairs.some((r) => /gate removed/.test(r))).toBe(false);
  });

  it("writes shop prices as tiers and sells ammo with every gun", () => {
    const a = city();
    const dix = a.skeleton!.npcs!.find((n) => n.id === "dix_halloran")!;
    dix.shop = [{ item: "shotgun_item", price: 3 }];
    const { spec } = compile(a);
    const shop = spec.npcs.find((n) => n.id === "dix_halloran")!.shop;
    expect(shop[0]).toEqual({ item: "shotgun_item", price: ECONOMY.price[3] });
    expect(shop.some((s) => s.item === "shells")).toBe(true);
  });

  it("a heal sold in a shop is the carried kind (used when hurt), not used up on purchase", () => {
    const a = city();
    const med = a.skeleton!.items!.find((i) => i.id === "medkit")!;
    med.kind = "heal";
    const { spec, repairs } = compile(a);
    expect(spec.items.find((i) => i.id === "medkit")!.kind).toBe("consumable");
    expect(repairs.some((r) => /medkit: a heal sold in a shop/.test(r))).toBe(true);
  });

  it("a block a build stage asks for gets the item that places it, and a source for that item", () => {
    // Written as a material with the block's name (a recipe makes it): that item places the block.
    const a = survival();
    const bed = a.skeleton!.items!.find((i) => i.id === "bed_item")!;
    bed.kind = "material";
    bed.ref = "";
    let spec = compile(a).spec;
    expect(spec.items.find((i) => i.id === "bed_item")).toMatchObject({ kind: "block", ref: "bed" });
    expect(spec.blocks!.find((b) => b.id === "bed")!.item).toBe("bed_item");
    // No item at all: one is made, crafted from the material the block is named after.
    const b = survival();
    b.skeleton!.items = b.skeleton!.items!.filter((i) => i.id !== "plank_wall_item");
    b.open!.crafting!.recipes = b.open!.crafting!.recipes.filter((r) => r.item !== "plank_wall_item");
    spec = compile(b).spec;
    const placer = spec.items.find((i) => i.kind === "block" && i.ref === "plank_wall")!;
    expect(placer).toBeTruthy();
    const r = spec.recipes!.find((x) => x.item === placer.id)!;
    expect(r.inputs[0]!.item).toBe("plank");
  });

  it("a station's same-named material is the item that places it: no second item of that name", () => {
    // From a real run: the model's recipe made a material "Furnace"; compile added a second "Furnace" to place the
    // station, and the one the mission had the player craft could not be put down.
    const a = survival();
    const f = a.skeleton!.items!.find((i) => i.id === "furnace_item")!;
    f.kind = "material";
    f.ref = "";
    const { spec, repairs } = compile(a);
    const furnaces = spec.items.filter((i) => i.name === f.name);
    expect(furnaces).toHaveLength(1);
    expect(furnaces[0]).toMatchObject({ id: "furnace_item", kind: "block", ref: "furnace" });
    expect(spec.blocks!.find((b) => b.id === "furnace")!.item).toBe("furnace_item");
    expect(spec.recipes!.filter((r) => r.item === "furnace_item")).toHaveLength(1);
    expect(repairs.some((r) => /block furnace: item furnace_item places it/.test(r)), repairs.join("\n")).toBe(true);
    // The same when no item was written at all and the station's own drop names it: the drop is the placing
    // item, not a material that takes its id.
    const b = survival();
    b.skeleton!.items = b.skeleton!.items!.filter((i) => i.id !== "furnace_item");
    Object.assign(b.open!.crafting!.blocks.find((x) => x.id === "furnace")!, { drop: "furnace_item", placeable: true });
    const again = compile(b).spec;
    const placers = again.items.filter((i) => i.id.startsWith("furnace_item") || i.name === "Furnace");
    expect(placers.map((i) => [i.id, i.kind, i.ref])).toEqual([["furnace_item", "block", "furnace"]]);
    expect(again.recipes!.filter((r) => r.item.startsWith("furnace_item"))).toHaveLength(1);
  });

  it("fills law ranks from members by toughness", () => {
    const a = city();
    a.open!.sandbox!.factions.find((f) => f.kind === "law")!.ranks = [];
    const law = compile(a).spec.factions!.find((f) => f.kind === "law")!;
    expect(law.ranks.map((r) => r.stars)).toEqual([1, 2, 3, 4, 5]);
    expect(law.ranks[0]!.enemy).toBe("watch_officer");
    expect(law.ranks[4]!.vehicle).toBeTruthy();
  });

  it("reads objectives that name a block: chopping a tree gathers its drop, breaking a seal enters the district", () => {
    const a = survival();
    const ms = a.open!.missions!.missions;
    Object.assign(ms[0]!.stages[0]!, { type: "destroy", ref: "oak_tree", n: 3 });
    a.open!.crafting!.blocks.find((b) => b.id === "delve_seal")!.regions = ["deepdelve"];
    Object.assign(ms[3]!.stages[0]!, { type: "destroy", ref: "Ironroot Seal", n: 1 });
    const { spec } = compile(a);
    expect(spec.quests[0]!.stages[0]!.objective).toEqual({ type: "gather", ref: "oak_log", to: "", n: 3 });
    expect(spec.quests[3]!.stages[0]!.objective).toEqual({ type: "reach", ref: "deepdelve", to: "", n: 1 });
    expect(spec.objects.some((o) => o.id.startsWith("oak_tree"))).toBe(false);
  });

  it("gathers what blocks drop: a loose name never turns into a tool", () => {
    const a = survival();
    Object.assign(a.open!.missions!.missions[3]!.stages[1]!, { type: "gather", ref: "iron", n: 6 });
    const { spec } = compile(a);
    expect(spec.quests[3]!.stages[1]!.objective).toEqual({ type: "gather", ref: "iron_ore", to: "", n: 6 });
  });

  it("names the issue wrote resolve to the tier they name: Wooden Pick is the Wood Pick, stone is the stone (#25)", () => {
    // The Fogbound Isle case: the picks the gates need written first among the items, the first pick named
    // "Wood Pick", the stone written as a material "Stone", the first mission asking for a "Wooden Pick" and the
    // later one gathering "stone". "Wooden Pick" and "Stone Pick" tied on word overlap and the first id won, and
    // "stone" was taken for the Stone Pick: the first mission made the Stone Pick, and "Gather 4 Stone Picks".
    const a = survival();
    const items = a.skeleton!.items as { id: string; name: string; kind: string }[];
    const picks = items.filter((i) => i.id === "stone_pick" || i.id === "iron_pick");
    const rest = items.filter((i) => !picks.includes(i) && i.id !== "stone");
    a.skeleton!.items = [...picks, ...rest] as NonNullable<typeof a.skeleton>["items"];
    items.find((i) => i.id === "wood_pick")!.name = "Wood Pick";
    a.open!.crafting!.materials = [{ id: "stone", name: "Stone", lookTags: "grey stone" }];
    const ms = a.open!.missions!.missions;
    ms[0]!.stages[4]!.ref = "Wooden Pick";
    Object.assign(ms[3]!.stages[0]!, { ref: "stone", n: 4 });
    const { spec } = compile(a);
    expect(spec.items.find((i) => i.id === "wood_pick")?.name).toBe("Wood Pick");
    expect(spec.items.some((i) => i.id === "stone" && i.kind === "material")).toBe(true);
    expect(spec.quests[0]!.stages[4]!.objective).toEqual({ type: "craft", ref: "wood_pick", to: "", n: 1 });
    expect(spec.quests[3]!.stages[0]!.objective).toEqual({ type: "gather", ref: "stone", to: "", n: 4 });
    expect(spec.quests[3]!.stages[1]!.objective.ref).toBe("stone_pick");
    // Recipes and drops made of stone use the stone, not a pick.
    expect(spec.blocks!.find((b) => b.id === "stone_rock")!.drops[0]!.item).toBe("stone");
    expect(spec.recipes!.find((r) => r.item === "stone_pick")!.inputs.map((i) => i.item)).toContain("stone");
  });

  it("repairs world-shape issues in code: seal kinds, rep gates at home, one crossing per seal", () => {
    const a = city();
    const regs = a.skeleton!.regions!;
    const old = regs.find((r) => r.id === "old_quarter")!;
    old.connections.find((c) => c.to === "palm_heights")!.gate = { kind: "rep", ref: "brass_gulls", n: 30 };
    regs.find((r) => r.id === "harbor_row")!.connections.find((c) => c.to === "cinder_yards")!.gate = { kind: "items", ref: "chits", n: 5 };
    // A second gated way into the Cinder Yards, from the Glass Mile.
    regs.find((r) => r.id === "glass_mile")!.connections.push({ to: "cinder_yards", gate: { kind: "flag", ref: "bridge_down", n: 0 } });
    const { spec, repairs } = compile(a);
    const conn = (from: string, to: string) => spec.regions.find((r) => r.id === from)!.connections.find((c) => c.to === to);
    expect(conn("old_quarter", "palm_heights")!.gate).toBeUndefined();
    expect(conn("harbor_row", "cinder_yards")!.gate!.kind).toBe("quest");
    expect(conn("glass_mile", "cinder_yards")).toBeUndefined();
    expect(repairs.some((r) => /sealed from several/.test(r))).toBe(true);
  });

  it("pays a mission once: a give_money beside the mission's own reward is dropped (#15)", () => {
    const a = city();
    const m1 = a.open!.missions!.missions.find((m) => m.id === "m1_wheels")!;
    m1.rewards = [...m1.rewards, { do: "give_money", ref: "", n: 1 }];
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m1_wheels")!;
    expect(q.mission!.reward).toBeGreaterThan(0);
    expect(q.rewards.some((r) => r.do === "give_money")).toBe(false);
    expect(repairs.some((r) => /m1_wheels: its give_money reward dropped/.test(r))).toBe(true);
  });

  it("seals a district a story mission says it opens, behind the flag it sets that nothing read (#22)", () => {
    // Neon Heat: the mission sets the flag and says "the gate to Slag Yards opens", but no connection was gated.
    const a = city();
    a.skeleton!.regions!.find((r) => r.id === "harbor_row")!.connections.find((c) => c.to === "cinder_yards")!.gate = { kind: "none", ref: "", n: 0 };
    const m4 = a.open!.missions!.missions.find((m) => m.id === "m4_witness")!;
    m4.desc = "Walk Ines Larkspur from her house in Palm Heights to Gull Hall in Harbor Row. She is safe, and the gate to the Cinder Yards opens.";
    const { spec, repairs } = compile(a);
    const conn = spec.regions.find((r) => r.id === "harbor_row")!.connections.find((c) => c.to === "cinder_yards")!;
    expect(conn.gate).toMatchObject({ kind: "flag", ref: "bridge_down" });
    expect(repairs.some((r) => /m4_witness says it opens cinder_yards/.test(r))).toBe(true);
    // A district the mission itself needs cannot be sealed behind it: the promise is left for the text pass to drop.
    const b = city();
    const m1 = b.open!.missions!.missions.find((m) => m.id === "m1_wheels")!;
    m1.desc = "Steal the courier van at Pier Four. You open Harbor Row.";
    m1.rewards = [...m1.rewards, { do: "set_flag", ref: "harbor_open", n: 0 }];
    const out = compile(b).spec;
    expect(out.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "harbor_row")!.gate).toBeUndefined();
  });

  it("creates destroy targets a mission names when the objects part did not write them", () => {
    const a = city();
    a.skeleton!.objects = a.skeleton!.objects!.filter((o) => !o.id.startsWith("relay_box"));
    const { spec } = compile(a);
    expect(spec.objects.filter((o) => o.id.startsWith("relay_box_"))).toHaveLength(3);
  });

  it("a destroy stage asking for more targets than exist gets copies of the one written", () => {
    const a = city();
    a.skeleton!.objects = a.skeleton!.objects!.filter((o) => o.id !== "relay_box_b" && o.id !== "relay_box_c");
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    relays.stages[0]!.ref = "relay_box_a";
    const { spec, repairs } = compile(a);
    const st = spec.quests.find((q) => q.id === "m5_relays")!.stages[0]!.objective;
    const n = spec.objects.filter((o) => o.id === st.ref || o.id.startsWith(`${st.ref}_`)).length;
    expect(n).toBeGreaterThanOrEqual(st.n);
    expect(repairs.some((r) => /added 2 more/.test(r))).toBe(true);
  });

  it("a recipe input nothing gives is dropped by the enemy named after it, or leaves the recipe", () => {
    const base = { player: { items: [] }, npcs: [], quests: [], objects: [], bosses: [], regions: [] } as unknown as Parameters<typeof settleRecipeInputs>[0];
    const s = {
      ...base,
      enemies: [{ id: "snow_wolf", name: "Snow Wolf", drops: [{ item: "ice_shards", chance: 0.4 }] }],
      blocks: [{ id: "pine", abundance: 3, drops: [{ item: "pine_log", n: 1 }] }],
      recipes: [
        { id: "r_fur_coat", item: "fur_coat", n: 1, inputs: [{ item: "wolf_fur", n: 4 }, { item: "pine_log", n: 3 }], station: "", known: true },
        { id: "r_charm", item: "charm", n: 1, inputs: [{ item: "moon_dust", n: 2 }, { item: "pine_log", n: 1 }], station: "", known: true },
        { id: "r_idol", item: "idol", n: 1, inputs: [{ item: "star_glass", n: 2 }], station: "", known: true },
      ],
    } as unknown as Parameters<typeof settleRecipeInputs>[0];
    const fixes: string[] = [];
    settleRecipeInputs(s, (m) => fixes.push(m));
    expect(s.enemies[0]!.drops).toContainEqual({ item: "wolf_fur", chance: 1 });
    expect(s.recipes![0]!.inputs.map((x) => x.item)).toEqual(["wolf_fur", "pine_log"]);
    expect(s.recipes![1]!.inputs.map((x) => x.item)).toEqual(["pine_log"]);
    expect(s.recipes![2]!.inputs).toEqual([{ item: "pine_log", n: 2 }]);
    expect(fixes).toHaveLength(3);
    // Nothing to do when every input has a source.
    settleRecipeInputs(s, (m) => fixes.push(m));
    expect(fixes).toHaveLength(3);
  });

  it("no circular tool requirements: a log only the first axe chops, for the first axe, is chopped by hand", () => {
    const s = {
      start: "hollow", player: { items: [] }, npcs: [], quests: [],
      items: [{ id: "iron_hatchet", name: "Iron Hatchet", kind: "tool", ref: "axe", n: 1 }, { id: "stone_pick", name: "Stone Pick", kind: "tool", ref: "pick", n: 1 }],
      blocks: [
        { id: "blackbark_tree", kind: "tree", tool: "axe", tier: 1, abundance: 3, drops: [{ item: "log", n: 1 }], regions: ["hollow"] },
        { id: "granite", kind: "rock", tool: "pick", tier: 1, abundance: 3, drops: [{ item: "stone", n: 1 }], regions: ["hollow"] },
        { id: "workbench", kind: "station", tool: "axe", tier: 0, abundance: 0, drops: [], item: "workbench_item", regions: [] },
      ],
      recipes: [
        { id: "r_bench", item: "workbench_item", n: 1, inputs: [{ item: "log", n: 4 }], station: "" },
        { id: "r_hatchet", item: "iron_hatchet", n: 1, inputs: [{ item: "log", n: 2 }], station: "workbench" },
        { id: "r_pick", item: "stone_pick", n: 1, inputs: [{ item: "log", n: 1 }], station: "workbench" },
      ],
    } as unknown as Parameters<typeof breakToolCycles>[0];
    const fixes = breakToolCycles(s);
    expect(s.blocks!.find((b) => b.id === "blackbark_tree")!.tier).toBe(0);
    // The pick is made from logs: its own rock stays at its tier.
    expect(s.blocks!.find((b) => b.id === "granite")!.tier).toBe(1);
    expect(fixes).toHaveLength(1);
    expect(breakToolCycles(s)).toEqual([]);
  });

  it("stages V1 would reject are repaired at the stage: impossible fails dropped, a yield given, dead stages dropped", () => {
    const s = {
      player: { items: [] }, objects: [], enemies: [], bosses: [],
      npcs: [{ id: "rosa", region: "dry_wells" }, { id: "cady", region: "dry_wells" }],
      regions: [{ id: "dry_wells", landmarks: [{ id: "old_mine" }] }, { id: "ridge", landmarks: [] }],
      factions: [],
      dialogues: [],
      blocks: [
        { id: "granite", kind: "rock", abundance: 3, drops: [{ item: "stone", n: 1 }], regions: ["ridge"] },
        { id: "copper_vein", kind: "ore", abundance: 2, drops: [{ item: "copper", n: 1 }], regions: ["dry_wells"] },
      ],
      recipes: [],
      quests: [
        { id: "m5", mission: { kind: "story", giver: "cady", at: "" }, stages: [
          { text: "", objective: { type: "reach", ref: "old_mine", to: "", n: 1 }, fail: [{ kind: "npc_dies", ref: "rosa", n: 0 }, { kind: "time_out", ref: "", n: 0 }] },
          { text: "", objective: { type: "escort", ref: "rosa", to: "old_mine", n: 1 }, fail: [{ kind: "npc_dies", ref: "rosa", n: 0 }] },
        ] },
        { id: "m6", mission: { kind: "story", giver: "cady", at: "" }, stages: [
          { text: "", objective: { type: "gather", ref: "glacier_ore", to: "", n: 3 } },
          { text: "", objective: { type: "craft", ref: "lantern", to: "", n: 1 } },
        ] },
        { id: "m4", mission: { kind: "story", giver: "", at: "old_mine" }, stages: [{ text: "", objective: { type: "choice", ref: "ledger_choice_made", to: "", n: 1 } }] },
      ],
    } as unknown as Parameters<typeof settleStages>[0];
    const fixes: string[] = [];
    settleStages(s, (m) => fixes.push(m));
    const [m5, m6, m4] = s.quests;
    // Rosa dying cannot fail the stage before she joins; a time_out with no timer cannot happen. The escort keeps its own.
    expect(m5!.stages[0]!.fail).toBeUndefined();
    expect(m5!.stages[1]!.fail).toEqual([{ kind: "npc_dies", ref: "rosa", n: 0 }]);
    // Nothing yields glacier ore: the ore of the giver's district does now. Nothing makes a lantern: that stage goes.
    expect(s.blocks!.find((b) => b.id === "copper_vein")!.drops).toContainEqual({ item: "glacier_ore", n: 1 });
    expect(m6!.stages.map((x) => x.objective.type)).toEqual(["gather"]);
    // A lone choice nobody can be asked: reaching the mission's place.
    expect(m4!.stages[0]!.objective).toMatchObject({ type: "reach", ref: "old_mine" });
    expect(fixes).toHaveLength(4);
  });

  it("what the main chain must have can be had: put down what nothing gives, price low what only shops sell", () => {
    // A deliver stage for an item nothing gives: it is put down at the giver's place when the stage begins.
    const a = city();
    const m3 = a.open!.missions!.missions.find((m) => m.id === "m3_runner")!;
    m3.stages = m3.stages.filter((st) => st.type !== "collect");
    for (const st of m3.stages) st.then = [];
    let res = compile(a);
    const deliver = res.spec.quests.find((q) => q.id === "m3_runner")!.stages.find((st) => st.objective.type === "deliver")!;
    expect(deliver.begin?.some((b) => b.do === "spawn_item" && b.ref === "ledger")).toBe(true);
    expect(res.repairs.some((r) => /nothing gave ledger/.test(r))).toBe(true);
    // A key only a shop sells, which a gate needs: the lowest price tier.
    const b = city();
    b.skeleton!.npcs!.find((n) => n.id === "dix_halloran")!.shop!.push({ item: "racer_title", price: 4 });
    const conn = b.skeleton!.regions!.find((r) => r.id === "glass_mile")!.connections!.find((c) => c.to === "nightjar_tower")!;
    conn.gate = { kind: "key", ref: "racer_title", n: 1 };
    res = compile(b);
    for (const n of res.spec.npcs) for (const x of n.shop) if (x.item === "racer_title") expect(x.price).toBe(ECONOMY.price[1]);
  });

  it("a first stage that talks to the mission's own giver is dropped (accepting the offer was that talk)", () => {
    const a = city();
    const m2 = a.open!.missions!.missions.find((m) => m.id === "m2_hot_cargo")!;
    m2.stages.unshift({ ...m2.stages[0]!, text: "Talk to Rook at Rook's Garage", type: "talk", ref: "rook_tamsin", to: "", n: 1, timer: 0, fail: "", failRef: "", begin: { do: "", ref: "", n: 0, at: "", text: "" }, then: [] });
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m2_hot_cargo")!;
    expect(q.stages[0]!.objective.type).toBe("collect");
    expect(q.stages).toHaveLength(3);
    expect(repairs.some((r) => /m2_hot_cargo: its first stage asked to talk to its own giver/.test(r))).toBe(true);
  });

  it("a first stage that reaches the place the mission is taken at is dropped (the player is there)", () => {
    const a = city();
    const m2 = a.open!.missions!.missions.find((m) => m.id === "m2_hot_cargo")!;
    const n = m2.stages.length;
    m2.stages.unshift({ ...m2.stages[0]!, text: "Go to Rook's Garage", type: "reach", ref: "rooks_garage", to: "", n: 1, timer: 2, fail: "", failRef: "", begin: { do: "call", ref: "rook_tamsin", n: 0, at: "", text: "Meet me at the garage." }, then: [] });
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m2_hot_cargo")!;
    expect(q.stages).toHaveLength(n);
    expect(q.stages[0]!.objective.type).not.toBe("reach");
    // Its call rides along with the stage that now begins when the mission is taken.
    expect(q.stages[0]!.begin?.some((b) => b.do === "call" && b.ref === "rook_tamsin")).toBe(true);
    expect(repairs.some((r) => /m2_hot_cargo: its first stage (asked to reach|went to) rooks_garage, where the mission is (taken|offered); dropped/.test(r))).toBe(true);
  });

  it("a stage that repeats the one before it (same objective and place) is merged into it", () => {
    const a = city();
    const m2 = a.open!.missions!.missions.find((m) => m.id === "m2_hot_cargo")!;
    const n = m2.stages.length;
    const base = { ...m2.stages[0]!, to: "", n: 1, timer: 0, fail: "", failRef: "", begin: { do: "", ref: "", n: 0, at: "", text: "" }, then: [] };
    m2.stages.unshift(
      { ...base, text: "Go to Pier Four", type: "reach", ref: "pier_four" },
      { ...base, text: "Reach Pier Four unseen", type: "reach", ref: "pier_four", begin: { do: "spawn_enemy", ref: "nightjar_thug", n: 2, at: "pier_four", text: "" } },
    );
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m2_hot_cargo")!;
    expect(q.stages).toHaveLength(n + 1);
    expect(q.stages[0]!.objective).toMatchObject({ type: "reach", ref: "pier_four" });
    // The later stage carries what the step asks (its begin actions): its text and actions stay.
    expect(q.stages[0]!.text).toMatch(/unseen/i);
    expect(q.stages[0]!.begin?.some((b) => b.do === "spawn_enemy" && b.ref === "nightjar_thug")).toBe(true);
    expect(q.stages[1]!.objective.type).not.toBe("reach");
    expect(repairs.some((r) => /m2_hot_cargo stage 2: repeated stage 1 \(reach pier_four\); the two are one stage/.test(r))).toBe(true);
  });

  it("a choice stage no dialogue offers becomes a talk with the giver", () => {
    const a = city();
    const m3 = a.open!.missions!.missions.find((m) => m.id === "m3_runner")!;
    // Before the ledger is grabbed: a talk with Rook right after handing him the ledger is that same conversation, and
    // one right before handing it over hands it over (#281, compile/open/met.ts), so either is settled away.
    m3.stages.splice(1, 0, { ...m3.stages[1]!, text: "Choose who gets the ledger", type: "choice", ref: "chose_police", to: "", n: 1 });
    const { spec, repairs } = compile(a);
    const st = spec.quests.find((q) => q.id === "m3_runner")!.stages[1]!;
    expect(st.objective).toMatchObject({ type: "talk", ref: "rook_tamsin" });
    expect(repairs.some((r) => /no dialogue offers the choice chose_police/.test(r))).toBe(true);
  });

  it("a gate nothing opens gets its opener from the mission before the first that needs the way, or goes", () => {
    const a = city();
    const m5 = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    m5.rewards = m5.rewards.filter((r) => r.ref !== "tower_open");
    let res = compile(a);
    // The finale is the first mission that goes into the tower; the story mission it requires opens it.
    const before = a.open!.missions!.missions.find((m) => m.kind === "finale")!.requires[0]!;
    expect(before).toBe("m5b_ledger");
    expect(res.spec.quests.find((q) => q.id === before)!.rewards.some((r) => r.do === "set_flag" && r.ref === "tower_open")).toBe(true);
    expect(res.repairs.some((r) => new RegExp(`nothing gave flag tower_open; mission ${before} now does`).test(r))).toBe(true);
    // A gate in front of the first mission's own district: nothing can come before it, so it is removed.
    const b = city();
    const oq = b.skeleton!.regions!.find((r) => r.id === "old_quarter")!;
    oq.connections!.find((c) => c.to === "harbor_row")!.gate = { kind: "flag", ref: "harbor_pass", n: 1 };
    res = compile(b);
    expect(res.spec.regions.find((r) => r.id === "old_quarter")!.connections.find((c) => c.to === "harbor_row")!.gate).toBeUndefined();
  });

  // Issue #46 (cannery-row-03, ringside-couriers-09): targets nobody wrote went to the first district after the
  // start, and "destroy relay_box_a x3" beside relay_box_b and _c made two more Relay Mast As.
  it("destroy targets nobody wrote stand where the mission is, not in a fallback district (#46)", () => {
    const a = city();
    a.skeleton!.objects = a.skeleton!.objects!.filter((o) => !o.id.startsWith("relay_box"));
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    // The stage before reaches Palm Heights; the destroy stage names no place.
    relays.stages.unshift({ ...relays.stages[1]!, type: "reach", ref: "palm_heights", to: "", n: 1, text: "Reach Palm Heights", begin: [] } as never);
    relays.stages[1] = { ...relays.stages[1]!, ref: "krall_stash", text: "Burn the three stashes", timer: 0 } as never;
    let spec = compile(a).spec;
    const made = spec.objects.filter((o) => o.id.startsWith("krall_stash"));
    expect(made).toHaveLength(3);
    expect(new Set(made.map((o) => o.region))).toEqual(new Set(["palm_heights"]));
    // A place the stage line names wins over the other stages.
    relays.stages[1] = { ...relays.stages[1]!, text: "Burn the three stashes at the Parcel Lockers" } as never;
    spec = compile(a).spec;
    expect(spec.objects.filter((o) => o.id.startsWith("krall_stash")).map((o) => o.at)).toEqual(["parcel_lockers", "parcel_lockers", "parcel_lockers"]);
  });

  it("breakables standing at the mission's place that the stage names are its targets; only the shortfall is added (#46)", () => {
    const a = city();
    a.skeleton!.objects = a.skeleton!.objects!.filter((o) => !o.id.startsWith("relay_box"));
    const barrel = { type: "breakable", lookTags: "stack of oak liquor barrels, stencilled K", region: "palm_heights", at: "parcel_lockers", item: "", flag: "", text: "", hidden: false };
    a.skeleton!.objects!.push({ ...barrel, id: "liquor_cask_a", name: "Stash Barrel A" } as never, { ...barrel, id: "liquor_cask_b", name: "Stash Barrel B" } as never);
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    relays.stages[0] = { ...relays.stages[0]!, ref: "krall_stash", text: "Burn the Krall Stash at the Parcel Lockers" } as never;
    const { spec } = compile(a);
    const st = spec.quests.find((q) => q.id === "m5_relays")!.stages[0]!.objective;
    expect(st.ref).toBe("liquor_cask");
    expect(spec.objects.filter((o) => o.id.startsWith("krall_stash"))).toEqual([]);
    const casks = spec.objects.filter((o) => o.id.startsWith("liquor_cask_"));
    expect(casks.map((o) => [o.id, o.name, o.at])).toEqual([
      ["liquor_cask_a", "Stash Barrel A", "parcel_lockers"], ["liquor_cask_b", "Stash Barrel B", "parcel_lockers"], ["liquor_cask_c", "Stash Barrel C", "parcel_lockers"],
    ]);
  });

  it("a destroy stage naming one of a lettered family counts the family and copies none (#46)", () => {
    const a = city();
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    relays.stages[0]!.ref = "relay_box_a";
    const { spec } = compile(a);
    expect(spec.quests.find((q) => q.id === "m5_relays")!.stages[0]!.objective).toMatchObject({ type: "destroy", ref: "relay_box", n: 3 });
    expect(spec.objects.filter((o) => o.id.startsWith("relay_box")).map((o) => o.id)).toEqual(["relay_box_a", "relay_box_b", "relay_box_c"]);
  });

  // Issue #84 (sky-shepherd-10): "Ring the 3 Calm Bells" was the first bell (a switch) used three times.
  it("an activate stage asking for n uses of one of a lettered family asks for each sibling once (#84)", () => {
    const a = city();
    const bell = { type: "switch", lookTags: "large bronze bell on a wooden frame", region: "palm_heights", at: "palm_gazebo", item: "", text: "", hidden: false };
    a.skeleton!.objects!.push(
      { ...bell, id: "calm_bell_a", name: "First Calm Bell", flag: "bell_a_rung" } as never,
      { ...bell, id: "calm_bell_b", name: "Second Calm Bell", flag: "bell_b_rung" } as never,
      { ...bell, id: "calm_bell_c", name: "Third Calm Bell", flag: "bell_c_rung" } as never,
    );
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    relays.stages.splice(1, 0, { ...relays.stages[1]!, type: "activate", ref: "calm_bell_a", to: "", n: 3, text: "Ring the 3 Calm Bells at the Palm Gazebo", begin: [] } as never);
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m5_relays")!;
    expect(q.stages.filter((s) => s.objective.type === "activate").map((s) => [s.objective.ref, s.objective.n, s.text])).toEqual([
      ["calm_bell_a", 1, "Ring the First Calm Bell at the Palm Gazebo"],
      ["calm_bell_b", 1, "Ring the Second Calm Bell at the Palm Gazebo"],
      ["calm_bell_c", 1, "Ring the Third Calm Bell at the Palm Gazebo"],
    ]);
    expect(repairs.some((r) => /one stage for each of calm_bell_a, calm_bell_b, calm_bell_c/.test(r))).toBe(true);
  });

  // Issue #78 (ringside-couriers-12): Tock, at the Signal Tower, opened with a timed "Drive to the Signal Tower".
  // Code review 5, e1: the dropped first stage was done as the mission was taken, so what it did then must
  // happen when the new first stage BEGINS; prepended to that stage's `then` it came after the stage it was for.
  it("a dropped first stage's completion actions run as the new first stage begins, not when it ends", () => {
    const a = city();
    const m2 = a.open!.missions!.missions.find((m) => m.id === "m2_hot_cargo")!;
    m2.stages.unshift({ ...m2.stages[0]!, text: "Go to Rook's Garage", type: "reach", ref: "rooks_garage", to: "", n: 1, timer: 0, fail: "", failRef: "", begin: { do: "", ref: "", n: 0, at: "", text: "" }, then: [{ do: "set_flag", ref: "garage_seen", n: 0, at: "", text: "" }, { do: "give_money", ref: "", n: 2, at: "", text: "" }] } as never);
    const q = compile(a).spec.quests.find((x) => x.id === "m2_hot_cargo")!;
    expect(q.stages[0]!.objective.type).not.toBe("reach");
    expect((q.stages[0]!.begin ?? []).some((b) => b.do === "set_flag" && b.ref === "garage_seen")).toBe(true);
    expect(q.stages[0]!.then.some((b) => b.do === "set_flag" && b.ref === "garage_seen")).toBe(false);
    // Money is paid once: `begin` runs again on every retry of the stage, so a payment never moves there (B2).
    expect((q.stages[0]!.begin ?? []).some((b) => b.do === "give_money")).toBe(false);
  });

  it("a first stage that goes where the mission is offered is dropped (#78)", () => {
    const a = city();
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    // captain_marrow gives it, standing at Gull Hall.
    relays.stages.unshift({ ...relays.stages[0]!, type: "drive", ref: "", to: "gull_hall", n: 1, timer: 2, text: "Drive to Gull Hall", begin: [] } as never);
    // The player starts with more than the stage asks for: it is met before it begins.
    const purse = a.skeleton!.player as { startItems: { item: string; n: number }[] };
    purse.startItems = [...purse.startItems.filter((x) => x.item !== "chits"), { item: "chits", n: 10 }];
    let { spec, repairs } = compile(a);
    let q = spec.quests.find((x) => x.id === "m5_relays")!;
    expect(q.stages.map((s) => s.objective.type)).toEqual(["destroy", "escape"]);
    expect(repairs.some((r) => /m5_relays: its first stage went to gull_hall/.test(r))).toBe(true);
    // A reach of the giver's own district is over before it starts too; a reach elsewhere stays.
    relays.stages[0] = { ...relays.stages[0]!, type: "reach", ref: "harbor_row", to: "", timer: 0, text: "Reach Harbor Row" } as never;
    q = compile(a).spec.quests.find((x) => x.id === "m5_relays")!;
    expect(q.stages.map((s) => s.objective.type)).toEqual(["destroy", "escape"]);
    relays.stages[0] = { ...relays.stages[0]!, ref: "palm_heights", text: "Reach Palm Heights" } as never;
    ({ spec, repairs } = compile(a));
    q = spec.quests.find((x) => x.id === "m5_relays")!;
    expect(q.stages.map((s) => s.objective.type)).toEqual(["reach", "destroy", "escape"]);
  });

  // Issue #83 (sky-shepherd-08): "Find 3 Wool Tufts" in a game paid in Wool Tufts passed before it began.
  it("a collect stage of the currency, or of a starting item never lost, is dropped; a reward a stage gave is not given twice (#83)", () => {
    const a = city();
    const relays = a.open!.missions!.missions.find((m) => m.id === "m5_relays")!;
    relays.stages.splice(1, 0, { ...relays.stages[1]!, type: "collect", ref: "chits", to: "", n: 3, text: "Find 3 Chits", begin: [{ do: "spawn_item", ref: "chits", n: 3, at: "relay_yard" }] } as never);
    let { spec, repairs } = compile(a);
    let q = spec.quests.find((x) => x.id === "m5_relays")!;
    expect(q.stages.map((s) => s.objective.type)).toEqual(["destroy", "escape"]);
    expect(q.stages.flatMap((s) => s.begin ?? []).some((b) => b.ref === "chits")).toBe(false);
    expect(repairs.some((r) => /collect 3 chits was met before it began/.test(r))).toBe(true);
    // "Earn a sum" the player does not start with is a real stage and stays (code review 5, e7): on the spec
    // itself, since compile first lowers a currency count to what the story pays.
    const earn = clone(OPEN_FIXTURES.open_saltmarrow!);
    const eq = earn.quests.find((x) => x.id === "m5_relays")!;
    const held = earn.player.items.find((x) => x.item === "chits")!.n;
    eq.stages.splice(1, 0, { text: "Earn the money", objective: { type: "collect", ref: "chits", to: "", n: held + 400 }, then: [] } as never);
    settleHeldCollects(earn, () => {});
    expect(eq.stages.some((st) => st.objective.type === "collect" && st.objective.ref === "chits")).toBe(true);
    eq.stages.find((st) => st.objective.type === "collect")!.objective.n = held;
    settleHeldCollects(earn, () => {});
    expect(eq.stages.some((st) => st.objective.type === "collect" && st.objective.ref === "chits")).toBe(false);
    // A tool the player starts with and nothing uses up: met before it begins too.
    const v = survival();
    const q1 = v.open!.missions!.missions[0]!;
    const tool = { id: "fishing_rod" };
    const pl = v.skeleton!.player as { startItems: { item: string; n: number }[] };
    pl.startItems = [...pl.startItems, { item: tool.id, n: 1 }];
    q1.stages.push({ ...q1.stages[0]!, type: "collect", ref: tool.id, to: "", n: 1, text: "Get the tool", begin: [], then: [{ do: "give_item", ref: "berries", n: 1 }] } as never);
    q1.rewards = [...(q1.rewards ?? []), { do: "give_item", ref: "berries", n: 1 }] as never;
    ({ spec, repairs } = compile(v));
    q = spec.quests.find((x) => x.id === spec.quests.find((y) => y.mission)!.id)!;
    expect(q.stages.some((s) => s.objective.type === "collect" && s.objective.ref === tool.id)).toBe(false);
    // Berries a stage handed over are not handed over again as the reward.
    expect(q.stages.some((s) => s.then.some((x) => x.ref === "berries"))).toBe(true);
    expect(q.rewards.some((x) => x.do === "give_item" && x.ref === "berries")).toBe(false);
    // Something the player may have eaten stays asked for: telling picked up from held needs the sim.
    const w = survival();
    const w1 = w.open!.missions!.missions[0]!;
    w1.stages.push({ ...w1.stages[0]!, type: "collect", ref: "berries", to: "", n: 2, text: "Pick 2 berries", begin: [] } as never);
    const ws = compile(w).spec;
    expect(ws.quests.find((x) => x.mission)!.stages.some((s) => s.objective.type === "collect" && s.objective.ref === "berries")).toBe(true);
  });

  // Issue #79 (ringside-couriers-13): the home "Drip Loft" was for sale at a second "Drip Loft" 33 tiles away.
  it("a place to buy that is the home is bought at the home's door; two places never share a name (#79)", () => {
    const a = city();
    const props = (a.open!.streets as { properties: Record<string, unknown>[] }).properties;
    props[0] = { ...props[0], id: "junos_loft", name: "Juno's Loft", at: "safehouse_loft" };
    // A place to buy written with only the name of a place standing in its district: that place.
    props[1] = { ...props[1], id: "point_house", name: "Lighthouse Point", at: "", region: "harbor_row" };
    let { spec } = compile(a);
    const lms = spec.regions.flatMap((r) => r.landmarks);
    expect(spec.properties!.filter((p) => p.id !== "quay_loft").map((p) => [p.id, p.at])).toEqual([["junos_loft", "safehouse_loft"], ["point_house", "lighthouse_point"]]);
    expect(lms.filter((l) => l.name === "Juno's Loft" || l.name === "Lighthouse Point").map((l) => l.id)).toEqual(["safehouse_loft", "lighthouse_point"]);
    // The home stays the safehouse it was.
    expect(lms.find((l) => l.id === "safehouse_loft")!.poi).toBe("safehouse");
    // Two landmarks of one name that are different places are told apart.
    const b = city();
    const sk = b.skeleton!.regions!.find((r) => r.id === "palm_heights")!;
    sk.landmarks!.find((l) => l.id === "palm_gazebo")!.name = "Pier Four";
    ({ spec } = compile(b));
    const names = spec.regions.flatMap((r) => r.landmarks.map((l) => l.name));
    expect(names.filter((n) => n === "Pier Four")).toHaveLength(1);
    expect(spec.regions.find((r) => r.id === "palm_heights")!.landmarks.find((l) => l.id === "palm_gazebo")!.name).toBe("Palm Heights Pier Four");
  });

  it("a timed destroy stage keeps its timer only with its targets together", () => {
    // Spread over one district: gathered at the first one's place, timer kept.
    const a = city();
    a.skeleton!.objects!.find((o) => o.id === "relay_box_b")!.at = "cinder_gate";
    let { spec } = compile(a);
    expect(spec.objects.filter((o) => o.id.startsWith("relay_box_")).map((o) => o.at)).toEqual(["relay_yard", "relay_yard", "relay_yard"]);
    expect(spec.quests.find((q) => q.id === "m5_relays")!.stages[0]!.timer).toBe(2);
    // In two districts: the stage loses its timer.
    const b = city();
    Object.assign(b.skeleton!.objects!.find((o) => o.id === "relay_box_c")!, { region: "harbor_row", at: "pier_four" });
    spec = compile(b).spec;
    const st = spec.quests.find((q) => q.id === "m5_relays")!.stages[0]!;
    expect(st.timer).toBeUndefined();
    expect((st.fail ?? []).some((f) => f.kind === "time_out")).toBe(false);
  });

  it("route, build and escort objectives end in the open districts", () => {
    const c = city();
    const fin = c.open!.missions!.missions.find((m) => m.kind === "finale")!;
    fin.stages[0] = { ...fin.stages[0]!, type: "drive", ref: "", to: "queen_office", n: 1, timer: 2 };
    const witness = c.open!.missions!.missions.find((m) => m.id === "m4_witness")!;
    c.open!.briefOpen!.places.find((p) => p.landmark === "larkspur_house")!.interior = true;
    const cs = compile(c).spec;
    const s0 = cs.quests.find((q) => q.mission?.kind === "finale")!.stages[0]!;
    expect(s0.objective).toMatchObject({ type: "reach", ref: "nightjar_tower" });
    expect(s0.timer).toBeUndefined();
    expect(cs.regions.flatMap((r) => r.landmarks).find((l) => l.id === "larkspur_house")!.interior).toBe(false);
    void witness;
    const v = survival();
    const q2 = v.open!.missions!.missions.find((m) => m.id === "q2_shelter")!;
    q2.stages[0]!.to = "spire_gate";
    const vs = compile(v).spec;
    const spire = vs.regions.find((r) => r.landmarks.some((l) => l.id === "spire_gate"))!;
    if (spire.layout !== "top_open") expect(vs.quests.find((q) => q.id === "q2_shelter")!.stages[0]!.objective.to).toBe("");
  });
});

// Stream K, Milestone 2: stages that are met before they begin (the shapes `playtest.open_stage_unplayed` reported on the
// stored open worlds) are settled by compile (open/met.ts). Each case is written into a reference game.
describe("open-world compile drops stages met before they begin", () => {
  const city = () => fromFixture(OPEN_FIXTURES.open_saltmarrow!);
  const base = { to: "", n: 1, timer: 0, fail: "", failRef: "", begin: { do: "", ref: "", n: 0, at: "", text: "" }, then: [] as unknown[] };
  const mission = (a: Authoring, id: string) => a.open!.missions!.missions.find((m) => m.id === id)!;
  const stages = (spec: GameSpec, id: string) => spec.quests.find((q) => q.id === id)!.stages.map((s) => `${s.objective.type} ${s.objective.ref || s.objective.to}`);

  it("a collect of what the mission's own earlier stage handed over is dropped, and a rule on a later stage follows", () => {
    const a = city();
    const m3 = mission(a, "m3_runner");
    m3.stages[0]!.then = [{ do: "give_item", ref: "ledger", n: 1 }] as never;
    // A rule on the hand-over (stage 3) must still fire after the stage before it is gone (code review 5, e9).
    (a.skeleton!.rules as unknown[]).push({ id: "after_handover", on: "quest_stage", ref: "m3_runner", n: 3, if: [], do: [{ do: "toast", ref: "", n: 0, at: "", text: "Rook has the ledger." }], once: true });
    const { spec, repairs } = compile(a);
    expect(stages(spec, "m3_runner")).toEqual(["chase runner_car", "deliver ledger"]);
    expect(repairs.some((r) => /m3_runner stage 2: collect ledger was met before it began \(the player already holds 1 ledger/.test(r))).toBe(true);
    expect(spec.rules.find((r) => r.id === "after_handover")).toMatchObject({ on: "quest_stage", ref: "m3_runner", n: 2 });
  });

  it("a talk after a hand-over to the same person stays when their dialogue offers a choice (an ending's choice is met there)", () => {
    const a = city();
    const m = mission(a, "m5b_ledger");
    // The ledger is handed to Captain Marrow, then the talk with her is where the player chooses who gets it.
    m.stages.splice(0, 0, { ...base, type: "deliver", ref: "ledger", to: "captain_marrow", text: "Bring the ledger to Captain Marrow", begin: { do: "give_item", ref: "ledger", n: 1, at: "", text: "" } } as never);
    const { spec } = compile(a);
    const got = stages(spec, "m5b_ledger");
    const di = got.indexOf("deliver ledger");
    expect(di).toBeGreaterThanOrEqual(0);
    expect(got[di + 1]).toBe("talk captain_marrow");
    expect(staticCheck(spec).issues.filter((i) => i.code === "open.ending_unreachable")).toEqual([]);
  });

  it("a collect of what a mission before it handed over is dropped; one the player may have used up stays", () => {
    const a = city();
    mission(a, "m3_runner").rewards = [...(mission(a, "m3_runner").rewards ?? []), { do: "give_item", ref: "bribe_file", n: 1 }] as never;
    let spec = compile(a).spec;
    expect(stages(spec, "m3c_file")).toEqual(["reach watch_station", "deliver bribe_file"]);
    // Its spare copy is not put down at the Watch Station.
    expect(spec.quests.find((q) => q.id === "m3c_file")!.stages.flatMap((s) => s.begin ?? []).some((x) => x.do === "spawn_item" && x.ref === "bribe_file")).toBe(false);
    // Another mission hands it in: the player may not hold it any more.
    const b = city();
    mission(b, "m3_runner").rewards = [...(mission(b, "m3_runner").rewards ?? []), { do: "give_item", ref: "bribe_file", n: 1 }] as never;
    mission(b, "m3b_bagman").stages.push({ ...base, text: "Hand the file to Rook", type: "deliver", ref: "bribe_file", to: "rook_tamsin" } as never);
    spec = compile(b).spec;
    expect(stages(spec, "m3c_file")).toContain("collect bribe_file");
    // A medkit the player may have used: stays.
    const c = city();
    const m3 = mission(c, "m3_runner");
    m3.stages[0]!.then = [{ do: "give_item", ref: "medkit", n: 1 }] as never;
    m3.stages.splice(1, 0, { ...base, text: "Pick up the medkit", type: "collect", ref: "medkit" } as never);
    expect(stages(compile(c).spec, "m3_runner")).toContain("collect medkit");
  });

  it("a reach of the place the stage before ends at is dropped (a fight there, a talk there, a landmark in the district)", () => {
    const a = city();
    const m2 = mission(a, "m2_hot_cargo");
    m2.stages.splice(1, 0,
      { ...base, text: "Beat the thugs at Pier Four", type: "defeat", ref: "nightjar_thug", n: 2, begin: { do: "spawn_enemy", ref: "nightjar_thug", n: 2, at: "pier_four", text: "" } } as never,
      { ...base, text: "Reach Pier Four", type: "reach", ref: "pier_four" } as never,
      { ...base, text: "Reach Harbor Row", type: "reach", ref: "harbor_row" } as never,
    );
    const m5 = mission(a, "m5_relays");
    m5.stages.splice(1, 0, { ...base, text: "Talk to Dix", type: "talk", ref: "dix_halloran" } as never, { ...base, text: "Go to Dix's Armory", type: "reach", ref: "dix_armory" } as never);
    const { spec, repairs } = compile(a);
    expect(stages(spec, "m2_hot_cargo")).toEqual(["collect gull_crate", "defeat nightjar_thug", "escape ", "deliver gull_crate"]);
    expect(stages(spec, "m5_relays")).toEqual(["destroy relay_box", "talk dix_halloran", "escape "]);
    expect(repairs.some((r) => /m2_hot_cargo stage 3: reach pier_four was met before it began \(the stage before ends at pier_four\)/.test(r))).toBe(true);
    // A reach somewhere else stays.
    const b = city();
    mission(b, "m5_relays").stages.splice(1, 0, { ...base, text: "Talk to Dix", type: "talk", ref: "dix_halloran" } as never, { ...base, text: "Go to the Gull Hall", type: "reach", ref: "gull_hall" } as never);
    expect(stages(compile(b).spec, "m5_relays")).toContain("reach gull_hall");
    // Ines stands at her house until the mission that makes her a companion is done; after it she may follow the player.
    const c = city();
    mission(c, "m4_witness").stages.splice(1, 0, { ...base, text: "Go to Larkspur House", type: "reach", ref: "larkspur_house" } as never);
    mission(c, "m5_relays").stages.splice(1, 0, { ...base, text: "Talk to Ines", type: "talk", ref: "ines_larkspur" } as never, { ...base, text: "Go to Larkspur House", type: "reach", ref: "larkspur_house" } as never);
    const cs = compile(c).spec;
    expect(stages(cs, "m4_witness")).toEqual(["talk ines_larkspur", "escort ines_larkspur"]);
    expect(stages(cs, "m5_relays")).toContain("reach larkspur_house");
  });

  it("a talk with the person the stage before handed something to is dropped: the hand-over was that conversation", () => {
    const a = city();
    mission(a, "m3_runner").stages.push({ ...base, text: "Talk to Rook", type: "talk", ref: "rook_tamsin", then: [{ do: "set_flag", ref: "rook_paid" }] } as never);
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m3_runner")!;
    expect(stages(spec, "m3_runner")).toEqual(["chase runner_car", "collect ledger", "deliver ledger"]);
    // What the talk did when it was done happens when the hand-over is done.
    expect(q.stages.at(-1)!.then.some((x) => x.do === "set_flag" && x.ref === "rook_paid")).toBe(true);
    expect(repairs.some((r) => /handing ledger to rook_tamsin in the stage before was that conversation/.test(r))).toBe(true);
  });

  it("a defeat of a boss an earlier stage already defeats is dropped; the finale keeps its fight, and a fight after a clear stays", () => {
    const a = city();
    const m5 = mission(a, "m5_relays");
    m5.stages.push(
      { ...base, text: "Defeat the Glass Queen", type: "defeat", ref: "glass_queen" } as never,
      { ...base, text: "Talk to Captain Marrow", type: "talk", ref: "captain_marrow" } as never,
      { ...base, text: "Defeat the Glass Queen again", type: "defeat", ref: "glass_queen" } as never,
    );
    let spec = compile(a).spec;
    expect(stages(spec, "m5_relays").filter((x) => x === "defeat glass_queen")).toHaveLength(1);
    expect(stages(spec, "m6_finale").at(-1)).toBe("defeat glass_queen");
    // The clear leaves the queen to the stage after it (clearSpares in @gen/sim): that fight is real.
    const b = city();
    mission(b, "m5_relays").stages.push(
      { ...base, text: "Clear the Nightjar Tower", type: "clear", ref: "nightjar_tower" } as never,
      { ...base, text: "Defeat the Glass Queen", type: "defeat", ref: "glass_queen" } as never,
    );
    spec = compile(b).spec;
    expect(stages(spec, "m5_relays").slice(-2)).toEqual(["clear nightjar_tower", "defeat glass_queen"]);
  });

  it("a clear of a district an earlier stage already clears is dropped", () => {
    const a = city();
    const m5 = mission(a, "m5_relays");
    m5.stages.unshift({ ...base, text: "Clear the Glass Mile", type: "clear", ref: "glass_mile" } as never);
    m5.stages.push({ ...base, text: "Clear the Glass Mile again", type: "clear", ref: "glass_mile" } as never);
    const { spec, repairs } = compile(a);
    expect(stages(spec, "m5_relays").filter((x) => x === "clear glass_mile")).toHaveLength(1);
    expect(repairs.some((r) => /clear glass_mile was met before it began \(an earlier stage already clears glass_mile\)/.test(r))).toBe(true);
  });

  it("a clear of a district where the world places no foes fights the foes the stage sends, else goes there", () => {
    const a = city();
    const m5 = mission(a, "m5_relays");
    // Palm Heights has no boss and is no gang's turf: "cleared" as soon as the player has been there.
    m5.stages.splice(1, 0,
      { ...base, text: "Clear the thugs out of Palm Heights", type: "clear", ref: "palm_heights", begin: { do: "spawn_enemy", ref: "nightjar_thug", n: 3, at: "palm_gazebo", text: "" } } as never,
      { ...base, text: "Talk to Dix", type: "talk", ref: "dix_halloran" } as never,
      { ...base, text: "Clear Palm Heights", type: "clear", ref: "palm_heights" } as never,
    );
    const { spec, repairs } = compile(a);
    const q = spec.quests.find((x) => x.id === "m5_relays")!;
    expect(q.stages[1]!.objective).toMatchObject({ type: "defeat", ref: "nightjar_thug", n: 3 });
    expect(q.stages[3]!.objective).toMatchObject({ type: "defeat", ref: "nightjar_thug", n: 3 });
    expect(repairs.some((r) => /clear palm_heights, where the world places no foes/.test(r))).toBe(true);
    // A district a gang holds keeps its clear.
    const b = city();
    mission(b, "m5_relays").stages.splice(1, 0, { ...base, text: "Clear the Glass Mile", type: "clear", ref: "glass_mile" } as never);
    expect(stages(compile(b).spec, "m5_relays")).toContain("clear glass_mile");
  });

  it("an escort or tail of a person to the place they stand at is a walk there", () => {
    const a = city();
    // Dix stands at his armory (Vesper is tailed elsewhere in another mission, so she may not be at her own place).
    mission(a, "m3b_bagman").stages[0] = { ...mission(a, "m3b_bagman").stages[0]!, ref: "dix_halloran", to: "dix_armory" } as never;
    mission(a, "m4_witness").stages[1] = { ...mission(a, "m4_witness").stages[1]!, to: "larkspur_house" } as never;
    const { spec, repairs } = compile(a);
    const tail = spec.quests.find((x) => x.id === "m3b_bagman")!.stages[0]!;
    expect(tail.objective).toMatchObject({ type: "reach", ref: "dix_armory" });
    expect(tail.text).toMatch(/^Go to /);
    // The escort of Ines to her own house is a walk there, which the talk with her at her house has already made.
    expect(repairs.some((r) => /escort ines_larkspur to larkspur_house, where ines_larkspur stands, passed at once; it is a walk/.test(r))).toBe(true);
    expect(stages(spec, "m4_witness")).toEqual(["talk ines_larkspur"]);
    expect(repairs.some((r) => /tail dix_halloran to dix_armory, where dix_halloran stands, passed at once/.test(r))).toBe(true);
    // A person following the player (recruited earlier in the mission) is a real escort.
    const b = city();
    const w = mission(b, "m4_witness");
    w.stages[0]!.then = [{ do: "recruit", ref: "ines_larkspur" }] as never;
    w.stages[1] = { ...w.stages[1]!, to: "larkspur_house" } as never;
    expect(compile(b).spec.quests.find((x) => x.id === "m4_witness")!.stages.at(-1)!.objective.type).toBe("escort");
  });

  it("a chest at the stage's own place no longer holds the item the stage puts down there", () => {
    const a = city();
    a.skeleton!.objects!.push({ id: "file_cabinet", type: "chest", name: "File Cabinet", lookTags: "grey steel filing cabinet", region: "glass_mile", at: "watch_station", item: "bribe_file", flag: "", text: "", hidden: false } as never);
    const { spec, repairs } = compile(a);
    expect(spec.objects.find((o) => o.id === "file_cabinet")?.item ?? "").toBe("");
    expect(stages(spec, "m3c_file")).toContain("collect bribe_file");
    expect(repairs.some((r) => /object file_cabinet: held bribe_file/.test(r))).toBe(true);
  });

  it("two talks with one person in a row are merged only when the second asks nothing new (code review 5, e11)", () => {
    const a = city();
    const m5 = mission(a, "m5_relays");
    m5.stages.splice(1, 0,
      { ...base, text: "Talk to Dix", type: "talk", ref: "dix_halloran" } as never,
      { ...base, text: "Ask Dix about the relay codes", type: "talk", ref: "dix_halloran" } as never,
    );
    expect(stages(compile(a).spec, "m5_relays").filter((x) => x === "talk dix_halloran")).toHaveLength(2);
    const b = city();
    mission(b, "m5_relays").stages.splice(1, 0,
      { ...base, text: "Talk to Dix", type: "talk", ref: "dix_halloran" } as never,
      { ...base, text: "Talk to Dix at his armory", type: "talk", ref: "dix_halloran" } as never,
    );
    expect(stages(compile(b).spec, "m5_relays").filter((x) => x === "talk dix_halloran")).toHaveLength(1);
  });
});

describe("open-world text", () => {
  it("starts the comprehension check at the first mission's marker and giver", () => {
    const spec = OPEN_FIXTURES.open_saltmarrow!;
    const t = truthOf(spec);
    expect(t.firstStep).toBe("Talk to Rook at Rook's Garage");
    const look = firstLook(spec);
    expect(look.quest).toBeNull();
    expect(look.marker).toContain("Wheels of Your Own");
    // K1: the engine's guide line is not handed to the tester; the marker reads as the map labels it.
    expect(renderFirstLook(look)).not.toContain("Guide line");
    expect(look.marker).toContain('"Rook: Wheels of Your Own"');
  });

  it("describes every new objective with its target and place", () => {
    for (const spec of Object.values(OPEN_FIXTURES)) {
      for (const q of spec.quests) for (const st of q.stages) expect(stepPhrase(spec, st.objective), `${q.id} ${st.objective.type}`).not.toBe("Press on");
    }
    const city = OPEN_FIXTURES.open_saltmarrow!;
    expect(stepPhrase(city, city.quests[0]!.stages[0]!.objective)).toBe("Steal the Courier Van and drive it to Rook's Garage in the Old Quarter");
    const vale = OPEN_FIXTURES.open_sundered_vale!;
    expect(stepPhrase(vale, vale.quests[0]!.stages[0]!.objective)).toBe("Gather 3 Oak Logs in Greenhollow");
    // The fleshed-out objectives name the target and the place too (docs/FLESHOUT.md).
    const line = (spec: GameSpec, o: Partial<GameSpec["quests"][number]["stages"][number]["objective"]>) => stepPhrase(spec, { type: "reach", ref: "", to: "", n: 1, ...o } as never);
    expect(line(city, { type: "job", ref: "cab_fares", n: 1 })).toBe("Finish a fare for Gull Cabs in the Old Quarter");
    expect(line(city, { type: "job", ref: "parcels", n: 3 })).toBe("Finish 3 deliveries for Parcel Run at the Parcel Lockers in Palm Heights");
    expect(line(city, { type: "buy", ref: "quay_loft" })).toMatch(/^Buy the Quay Loft in /);
    expect(line(city, { type: "tail", ref: "vesper_kade", to: "pier_four" })).toBe("Follow Vesper Kade to Pier Four in Harbor Row without being seen");
    expect(line(city, { type: "discover", ref: "secret", n: 1 })).toBe("Find a hidden stash in a building or on a roof");
    expect(line(vale, { type: "tame", ref: "ridge_goat", n: 1 })).toMatch(/^Tame a Ridge Goat in .+: feed it Berries$/);
  });
});

describe("open-world authoring", () => {
  it("every new section stays under the strict-decoding node limit", () => {
    for (const [n, s] of [["briefOpen", briefOpenSchema()], ["sandbox", sandboxSchema()], ["crafting", craftingSchema()], ["missions", missionsSchema()]] as const) {
      expect(schemaSize(s.json), n).toBeLessThanOrEqual(50);
    }
  });

  it("compiles any in-schema open-world authoring into a valid spec without dangling references", () => {
    const pool = [
      ...Object.values(OPEN_FIXTURES).flatMap((s) => [...s.regions.map((r) => r.id), ...s.items.map((i) => i.id), ...(s.vehicles ?? []).map((v) => v.id), ...(s.blocks ?? []).map((b) => b.id), ...s.npcs.map((n) => n.id), ...s.quests.map((q) => q.id), ...s.regions.flatMap((r) => r.landmarks.map((l) => l.id))]),
      "pick", "axe", "the old docks", "", "x",
    ];
    for (let seed = 1; seed <= 16; seed++) {
      const r = rng(seed * 7919);
      const family = (["city", "survival", "both", "core"] as const)[seed % 4]!;
      const base = decompile(seed % 2 ? OPEN_FIXTURES.open_saltmarrow! : OPEN_FIXTURES.open_sundered_vale!);
      const a: Authoring = {
        seed,
        axes: base.axes,
        brief: arbitrary(briefSchema("top", true).json, r, pool) as Authoring["brief"],
        skeleton: arbitrary(skeletonSchema("top", true).json, r, pool) as Authoring["skeleton"],
        narrative: arbitrary(narrativeSchema().json, r, pool) as Authoring["narrative"],
        encounters: arbitrary(encountersSchema(true).json, r, pool) as Authoring["encounters"],
        tables: arbitrary(tablesSchema().json, r, pool) as Authoring["tables"],
        open: {
          family,
          briefOpen: seed % 5 === 0 ? null : (arbitrary(briefOpenSchema().json, r, pool) as never),
          sandbox: arbitrary(sandboxSchema().json, r, pool) as never,
          crafting: arbitrary(craftingSchema().json, r, pool) as never,
          missions: seed % 7 === 0 ? null : (arbitrary(missionsSchema().json, r, pool) as never),
        },
      };
      let spec: GameSpec;
      try {
        spec = compile(clone(a)).spec;
      } catch (e) {
        throw new Error(`seed ${seed} (${family}): ${(e as Error).message.slice(0, 2000)}`);
      }
      expect(() => parseSpec(spec)).not.toThrow();
      expect(spec.open?.family).toBe(family);
      expect(spec.regions.find((x) => x.id === spec.start)!.layout).toBe("top_open");
      const dangling = collectRefs(spec).filter((u) => !refExists(spec, u.table, u.ref));
      expect(dangling, `seed ${seed} (${family})`).toEqual([]);
      expect(spec.quests.filter((q) => q.mission?.kind === "finale").length, `seed ${seed}`).toBeLessThanOrEqual(1);
      for (const q of spec.quests) for (const st of q.stages) {
        if (st.timer) expect(["race", "drive", "reach", "deliver", "steal", "escort", "chase", "destroy"], `seed ${seed} ${q.id}`).toContain(st.objective.type);
      }
    }
  });
});

describe("the finale's seal is put where the world generator reads it (code review 4, finding 5)", () => {
  const towerDoor = (spec: GameSpec) => {
    const a = buildWorld(spec, 1).areas.open!;
    const e = a.exits.find((x) => x.toArea === "nightjar_tower")!;
    return { district: districtAt(a, e.rect.x + e.rect.w / 2, e.rect.y + e.rect.h / 2), gate: e.gate ?? a.spawns.find((s) => s.objectType === "door" && Math.abs(s.x - (e.rect.x + e.rect.w / 2)) < 2 && Math.abs(s.y - (e.rect.y + e.rect.h / 2)) < 2)?.props?.gate };
  };
  const seal = (spec: GameSpec) => { const fixes: string[] = []; sealFinale(spec, (m) => fixes.push(m)); return fixes; };

  it("the reference city's tower door is gated by its flag as written", () => {
    expect(towerDoor(clone(OPEN_FIXTURES.open_saltmarrow!))).toMatchObject({ district: "glass_mile", gate: { kind: "flag", ref: "tower_open" } });
  });

  it("a finale region joined only from its own side: a connection is created on the district's side, and the door is gated", () => {
    const spec = clone(OPEN_FIXTURES.open_saltmarrow!);
    const gm = spec.regions.find((r) => r.id === "glass_mile")!;
    gm.connections = gm.connections.filter((c) => c.to !== "nightjar_tower");
    expect(towerDoor(spec)).toEqual({ district: "glass_mile", gate: undefined });
    expect(staticCheck(spec).issues.some((i) => i.code === "open.finale_open")).toBe(true);
    expect(seal(spec)).toEqual([expect.stringMatching(/nightjar_tower, where the story ends, was open/)]);
    expect(gm.connections.find((c) => c.to === "nightjar_tower")).toEqual({ to: "nightjar_tower", gate: { kind: "flag", ref: "tower_open", n: 1 } });
    expect(staticCheck(spec).issues.filter((i) => i.code === "open.finale_open")).toEqual([]);
    expect(towerDoor(spec)).toMatchObject({ district: "glass_mile", gate: { kind: "flag", ref: "tower_open" } });
  });

  it("two districts point at the finale region, the first ungated: that one, where the door is built, is sealed", () => {
    const spec = clone(OPEN_FIXTURES.open_saltmarrow!);
    const hr = spec.regions.find((r) => r.id === "harbor_row")!;
    hr.connections.push({ to: "nightjar_tower" });
    expect(towerDoor(spec)).toEqual({ district: "harbor_row", gate: undefined });
    expect(staticCheck(spec).issues.some((i) => i.code === "open.finale_open")).toBe(true);
    seal(spec);
    expect(hr.connections.find((c) => c.to === "nightjar_tower")!.gate).toEqual({ kind: "flag", ref: "tower_open", n: 1 });
    expect(staticCheck(spec).issues.filter((i) => i.code === "open.finale_open")).toEqual([]);
    expect(finaleSeal(spec)).toBeNull();
    expect(towerDoor(spec)).toMatchObject({ district: "harbor_row", gate: { kind: "flag", ref: "tower_open" } });
  });
});
